export async function passwordAuth(client, { signup, email, password, name = "" }) {
  const result = signup
    ? await client.auth.signUp({ email, password, options: { data: { full_name: name } } })
    : await client.auth.signInWithPassword({ email, password });
  if (result.error) throw result.error;
  if (!result.data?.session) {
    if (signup && result.data?.user) return { needsEmailConfirmation: true, user: result.data.user };
    throw new Error("Não foi possível iniciar a sessão. Verifique o e-mail e a palavra-passe.");
  }
  return { needsEmailConfirmation: false, session: result.data.session, user: result.data.user };
}
