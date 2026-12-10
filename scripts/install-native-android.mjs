import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const android = path.join(root, "android");
const app = path.join(android, "app", "src", "main");
if (!fs.existsSync(app)) throw new Error("Android project not found. Run npx cap add android first.");

const packageDir = path.join(app, "java", "com", "lifelock", "app");
fs.mkdirSync(packageDir, { recursive: true });
for (const name of [
  "LifelockProtectionPlugin.java",
  "LifelockDeviceAdminReceiver.java",
  "AppGuardAccessibilityService.java",
  "BlockActivity.java",
  "WakeCheckinActivity.java",
]) {
  fs.copyFileSync(path.join(root, "native", "android", name), path.join(packageDir, name));
}

const xmlDir = path.join(app, "res", "xml");
const valuesDir = path.join(app, "res", "values");
fs.mkdirSync(xmlDir, { recursive: true });
fs.mkdirSync(valuesDir, { recursive: true });
fs.copyFileSync(path.join(root, "native", "android", "lifelock_accessibility_service.xml"), path.join(xmlDir, "lifelock_accessibility_service.xml"));
fs.copyFileSync(path.join(root, "native", "android", "lifelock_device_admin.xml"), path.join(xmlDir, "lifelock_device_admin.xml"));
fs.copyFileSync(path.join(root, "native", "android", "lifelock_strings.xml"), path.join(valuesDir, "lifelock_strings.xml"));

const settingsGradlePath = path.join(android, "settings.gradle");
if (fs.existsSync(settingsGradlePath)) {
  let gradleSettings = fs.readFileSync(settingsGradlePath, "utf8");
  const mirror = 'maven { url "https://maven-central.storage-download.googleapis.com/maven2/" }';
  if (!gradleSettings.includes("maven-central.storage-download.googleapis.com")) {
    gradleSettings = gradleSettings.replace(/repositories\s*\{/g, match => match + "\n        " + mirror);
    fs.writeFileSync(settingsGradlePath, gradleSettings);
  }
}

const manifestPath = path.join(app, "AndroidManifest.xml");
let manifest = fs.readFileSync(manifestPath, "utf8");
const permissions = [
  "android.permission.INTERNET",
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.POST_NOTIFICATIONS"
];
for (const permission of permissions) {
  if (!manifest.includes('android:name="' + permission + '"')) {
    manifest = manifest.replace("<application", '    <uses-permission android:name="' + permission + '" />\n    <application');
  }
}

if (!manifest.includes("<queries>")) {
  manifest = manifest.replace("<application", [
    "    <queries>",
    "        <intent>",
    "            <action android:name=\"android.intent.action.MAIN\" />",
    "            <category android:name=\"android.intent.category.LAUNCHER\" />",
    "        </intent>",
    "    </queries>",
    "    <application"
  ].join("\n"));
}

const components = [
  "        <activity\n            android:name=\".BlockActivity\"\n            android:exported=\"false\"\n            android:excludeFromRecents=\"true\"\n            android:launchMode=\"singleTop\"\n            android:theme=\"@android:style/Theme.Material.NoActionBar\" />",
  "        <activity\n            android:name=\".WakeCheckinActivity\"\n            android:exported=\"false\"\n            android:excludeFromRecents=\"true\"\n            android:launchMode=\"singleTop\"\n            android:theme=\"@android:style/Theme.Material.NoActionBar\" />",
  "        <service\n            android:name=\".AppGuardAccessibilityService\"\n            android:permission=\"android.permission.BIND_ACCESSIBILITY_SERVICE\"\n            android:exported=\"true\">\n            <intent-filter>\n                <action android:name=\"android.accessibilityservice.AccessibilityService\" />\n            </intent-filter>\n            <meta-data\n                android:name=\"android.accessibilityservice\"\n                android:resource=\"@xml/lifelock_accessibility_service\" />\n        </service>",
];
components.splice(2, 0, "        <receiver\n            android:name=\".LifelockDeviceAdminReceiver\"\n            android:permission=\"android.permission.BIND_DEVICE_ADMIN\"\n            android:exported=\"true\">\n            <meta-data\n                android:name=\"android.app.device_admin\"\n                android:resource=\"@xml/lifelock_device_admin\" />\n            <intent-filter>\n                <action android:name=\"android.app.action.DEVICE_ADMIN_ENABLED\" />\n            </intent-filter>\n        </receiver>");

if (!manifest.includes('android:name=".BlockActivity"')) {
  manifest = manifest.replace("</application>", components.join("\n") + "\n    </application>");
}
fs.writeFileSync(manifestPath, manifest);

const mainCandidates = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name === "MainActivity.java") mainCandidates.push(full);
  }
}
walk(path.join(app, "java"));
if (!mainCandidates.length) throw new Error("Capacitor MainActivity.java was not found.");
const mainPath = mainCandidates[0];
let main = fs.readFileSync(mainPath, "utf8");
if (!main.includes("registerPlugin(LifelockProtectionPlugin.class)")) {
  if (!main.includes("import android.os.Bundle;")) {
    main = main.replace(/(package [^;]+;\s*)/, "$1\nimport android.os.Bundle;\n");
  }
  const classPattern = /(public class MainActivity extends BridgeActivity\s*\{)/;
  if (!classPattern.test(main)) throw new Error("Unexpected MainActivity structure; native plugin was not registered.");
  main = main.replace(classPattern, "$1\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(LifelockProtectionPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n");
  fs.writeFileSync(mainPath, main);
}
// Configure release signing only when a private keystore is supplied by CI secrets.
const appGradlePath = path.join(android, "app", "build.gradle");
if (!fs.existsSync(appGradlePath)) throw new Error("Android app Gradle file was not generated.");
let appGradle = fs.readFileSync(appGradlePath, "utf8");
if (!appGradle.includes("LIFELOCK_RELEASE_SIGNING")) {
  if (!appGradle.includes("android {")) throw new Error("Unexpected Android Gradle structure; release signing was not configured.");
  const signingBlock = [
    "android {",
    "    // LIFELOCK_RELEASE_SIGNING",
    "    signingConfigs {",
    "      release {",
    "        def keystorePath = System.getenv(\"ANDROID_KEYSTORE_PATH\")",
    "        if (keystorePath != null && !keystorePath.isBlank()) {",
    "          storeFile file(keystorePath)",
    "          storePassword System.getenv(\"ANDROID_KEYSTORE_PASSWORD\")",
    "          keyAlias System.getenv(\"ANDROID_KEY_ALIAS\")",
    "          keyPassword System.getenv(\"ANDROID_KEY_PASSWORD\")",
    "        }",
    "      }",
    "    }"
  ].join("\n");
  appGradle = appGradle.replace("android {", signingBlock);
  const releaseBlock = /(buildTypes\s*\{[\s\S]*?release\s*\{)/;
  if (!releaseBlock.test(appGradle)) throw new Error("Release build type was not found; release signing was not configured.");
  appGradle = appGradle.replace(releaseBlock, "$1\n            if (System.getenv(\"ANDROID_KEYSTORE_PATH\")) {\n                signingConfig signingConfigs.release\n            }");
  fs.writeFileSync(appGradlePath, appGradle);
}
console.log("LIFELOCK native Android protection files installed.");
