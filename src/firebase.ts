// Load the SDK once, whether the account or the lending desk opens first.
const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};
export const accountReady = Object.values(config).every(Boolean);

let loaded: ReturnType<typeof load> | null = null;
async function load() {
  const [{ initializeApp }, auth, store] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
  const app = initializeApp(config as Required<typeof config>);
  // App Check: Firebase only honours requests that carry a token proving they come from this site, so a script with the
  // public config cannot spend the project's free quota. Rules still decide what each signed-in learner may touch.
  const site = env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
  if (site) {
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check');
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(site), isTokenAutoRefreshEnabled: true });
  }
  return { auth, store, a: auth.getAuth(app), db: store.getFirestore(app) };
}
export const fb = () => (loaded ??= load());
