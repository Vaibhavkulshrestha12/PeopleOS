import SignInButton from "./sign-in-button";

export const metadata = { title: "Sign in · PeopleOS" };

export default function SignInPage() {
  const configured = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET && process.env.AUTH_SECRET);

  return (
    <main className="signin-page">
      <section className="signin-card">
        <a className="signin-brand" href="/" aria-label="PeopleOS home">
          <span className="brand-mark">p</span>
          <span>people<span className="brand-light">os</span></span>
        </a>
        <p className="eyebrow">ACEVECTOR PEOPLE WORKSPACE</p>
        <h1>Welcome back</h1>
        <p className="signin-copy">Sign in with your work Google account to continue to PeopleOS.</p>
        {configured ? <SignInButton /> : (
          <div className="signin-setup" role="status">
            Add <code>AUTH_SECRET</code>, <code>AUTH_GOOGLE_ID</code>, and <code>AUTH_GOOGLE_SECRET</code> to <code>.env.local</code>, then restart the app.
          </div>
        )}
        <p className="signin-foot">Access is managed by your organization.</p>
      </section>
    </main>
  );
}
