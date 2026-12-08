package com.lifelock.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.VpnService;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.content.pm.ServiceInfo;

import org.json.JSONArray;

import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

public class AdultDnsVpnService extends VpnService {
    private static final String CHANNEL_ID = "lifelock_protection";
    private static volatile boolean running = false;
    private final AtomicBoolean keepRunning = new AtomicBoolean(false);
    private ParcelFileDescriptor vpnInterface;
    private Thread worker;

    public static boolean isRunning() { return running; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForegroundNotification();
        if (!keepRunning.get()) establishVpn();
        return START_STICKY;
    }

    private void startForegroundNotification() {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "Proteção LIFELOCK", NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Estado do filtro de conteúdo adulto");
            manager.createNotificationChannel(channel);
        }
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pending = launch == null ? null : PendingIntent.getActivity(
            this, 1, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);
        builder.setSmallIcon(android.R.drawable.ic_lock_lock)
            .setContentTitle("LIFELOCK — filtro adulto")
            .setContentText("Filtragem DNS ativa neste dispositivo")
            .setOngoing(true)
            .setCategory(Notification.CATEGORY_SERVICE);
        if (pending != null) builder.setContentIntent(pending);
        Notification notification = builder.build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(7101, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(7101, notification);
        }
    }

    private void establishVpn() {
        try {
            Builder builder = new Builder()
                .setSession("LIFELOCK — filtro adulto")
                .setMtu(1500)
                .addAddress("10.77.77.1", 24)
                .addDnsServer("10.77.77.2")
                .addRoute("10.77.77.2", 32)
                .addRoute("1.1.1.1", 32)
                .addRoute("1.0.0.1", 32)
                .addRoute("8.8.8.8", 32)
                .addRoute("8.8.4.4", 32)
                .addRoute("9.9.9.9", 32);
            vpnInterface = builder.establish();
            if (vpnInterface == null) {
                stopSelf();
                return;
            }
            keepRunning.set(true);
            running = true;
            worker = new Thread(this::runDnsLoop, "LIFELOCK-DNS");
            worker.start();
        } catch (Exception error) {
            running = false;
            keepRunning.set(false);
            stopSelf();
        }
    }

    private void runDnsLoop() {
        byte[] buffer = new byte[32767];
        try (FileInputStream input = new FileInputStream(vpnInterface.getFileDescriptor());
             FileOutputStream output = new FileOutputStream(vpnInterface.getFileDescriptor())) {
            while (keepRunning.get()) {
                int length = input.read(buffer);
                if (length <= 0) continue;
                byte[] packet = Arrays.copyOf(buffer, length);
                byte[] response = handleDnsPacket(packet);
                if (response != null) output.write(response);
            }
        } catch (Exception ignored) {
        } finally {
            running = false;
            keepRunning.set(false);
        }
    }

    private byte[] handleDnsPacket(byte[] packet) {
        try {
            if (packet.length < 28 || (packet[0] >> 4 & 0x0f) != 4 || (packet[9] & 0xff) != 17) return null;
            int ipHeaderLength = (packet[0] & 0x0f) * 4;
            if (packet.length < ipHeaderLength + 8) return null;
            int destinationPort = u16(packet, ipHeaderLength + 2);
            if (destinationPort != 53) return null;
            int udpLength = u16(packet, ipHeaderLength + 4);
            int dnsLength = Math.min(udpLength - 8, packet.length - ipHeaderLength - 8);
            if (dnsLength < 12) return null;
            byte[] query = Arrays.copyOfRange(packet, ipHeaderLength + 8, ipHeaderLength + 8 + dnsLength);
            String domain = readQuestionDomain(query);
            byte[] dnsResponse = isCustomBlocked(domain) ? makeNxDomain(query) : forwardDns(query);
            if (dnsResponse == null) return null;
            return buildIpv4UdpResponse(packet, ipHeaderLength, dnsResponse);
        } catch (Exception ignored) {
            return null;
        }
    }

    private byte[] forwardDns(byte[] query) {
        try (DatagramSocket socket = new DatagramSocket()) {
            protect(socket);
            socket.setSoTimeout(2500);
            byte[] upstream = new byte[4096];
            InetAddress server = InetAddress.getByName("1.1.1.3"); // Cloudflare malware + adult-content family filter
            socket.send(new DatagramPacket(query, query.length, server, 53));
            DatagramPacket response = new DatagramPacket(upstream, upstream.length);
            socket.receive(response);
            return Arrays.copyOf(response.getData(), response.getLength());
        } catch (Exception ignored) {
            return null;
        }
    }

    private String readQuestionDomain(byte[] dns) {
        try {
            int index = 12;
            StringBuilder domain = new StringBuilder();
            while (index < dns.length) {
                int size = dns[index++] & 0xff;
                if (size == 0) break;
                if ((size & 0xc0) != 0 || index + size > dns.length) break;
                if (domain.length() > 0) domain.append('.');
                domain.append(new String(dns, index, size, StandardCharsets.US_ASCII));
                index += size;
            }
            return domain.toString().toLowerCase(Locale.ROOT);
        } catch (Exception ignored) { return ""; }
    }

    private boolean isCustomBlocked(String host) {
        if (host == null || host.isEmpty()) return false;
        SharedPreferences prefs = getSharedPreferences("lifelock_protection", MODE_PRIVATE);
        try {
            JSONArray domains = new JSONArray(prefs.getString("customDomains", "[]"));
            for (int i = 0; i < domains.length(); i++) {
                String blocked = domains.optString(i).toLowerCase(Locale.ROOT).trim();
                if (!blocked.isEmpty() && (host.equals(blocked) || host.endsWith("." + blocked))) return true;
            }
        } catch (Exception ignored) { }
        return false;
    }

    private byte[] makeNxDomain(byte[] query) {
        byte[] response = Arrays.copyOf(query, query.length);
        int flags = (((query[2] & 0xff) << 8) | (query[3] & 0xff));
        flags = (flags | 0x8000) & 0xfff0;
        flags |= 0x0003; // NXDOMAIN
        response[2] = (byte) (flags >> 8);
        response[3] = (byte) flags;
        response[6] = 0; response[7] = 0;
        response[8] = 0; response[9] = 0;
        response[10] = 0; response[11] = 0;
        return response;
    }

    private byte[] buildIpv4UdpResponse(byte[] original, int originalHeaderLength, byte[] dns) {
        int totalLength = 20 + 8 + dns.length;
        byte[] result = new byte[totalLength];
        result[0] = 0x45;
        result[1] = 0;
        put16(result, 2, totalLength);
        result[4] = original[4]; result[5] = original[5];
        result[6] = 0x40; result[7] = 0;
        result[8] = 64;
        result[9] = 17;
        // Reply source is the destination address of the intercepted query.
        System.arraycopy(original, 16, result, 12, 4);
        System.arraycopy(original, 12, result, 16, 4);
        put16(result, 10, checksum(result, 0, 20));
        put16(result, 20, 53);
        put16(result, 22, u16(original, originalHeaderLength));
        put16(result, 24, 8 + dns.length);
        put16(result, 26, 0); // IPv4 permits an omitted UDP checksum.
        System.arraycopy(dns, 0, result, 28, dns.length);
        return result;
    }

    private int u16(byte[] bytes, int offset) {
        return ((bytes[offset] & 0xff) << 8) | (bytes[offset + 1] & 0xff);
    }

    private void put16(byte[] bytes, int offset, int value) {
        bytes[offset] = (byte) (value >> 8);
        bytes[offset + 1] = (byte) value;
    }

    private int checksum(byte[] bytes, int offset, int length) {
        long sum = 0;
        for (int i = offset; i < offset + length; i += 2) {
            int word = (bytes[i] & 0xff) << 8;
            if (i + 1 < offset + length) word |= bytes[i + 1] & 0xff;
            sum += word;
        }
        while ((sum >> 16) != 0) sum = (sum & 0xffff) + (sum >> 16);
        return (int) (~sum) & 0xffff;
    }

    @Override
    public void onRevoke() {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        keepRunning.set(false);
        running = false;
        try { if (vpnInterface != null) vpnInterface.close(); } catch (Exception ignored) { }
        if (worker != null) worker.interrupt();
        super.onDestroy();
    }
}