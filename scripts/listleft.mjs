// Lists what is left in users and codes, then deletes its own anonymous sign-in.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('../package.json', import.meta.url));
const { initializeApp, deleteApp } = await import(pathToFileURL(require.resolve('firebase/app')).href);
const { getAuth, signInAnonymously, deleteUser } = await import(pathToFileURL(require.resolve('firebase/auth')).href);
const F = await import(pathToFileURL(require.resolve('firebase/firestore')).href);
const app = initializeApp({
  apiKey: 'AIzaSyDZxXJMF7mpBenO-7mojCpjZoUUalj_M0Y',
  authDomain: 'quest-8bb59.firebaseapp.com',
  projectId: 'quest-8bb59',
  appId: '1:337315275877:web:cdec8ea9b3196593b8928c',
}, 'lister');
const auth = getAuth(app);
const db = F.getFirestore(app);
await signInAnonymously(auth);
for (const c of ['users', 'codes']) {
  const s = await F.getDocs(F.collection(db, c));
  console.log(c, s.size);
  s.forEach((d) => console.log(' ', d.id, JSON.stringify(d.data())));
}
await deleteUser(auth.currentUser);
await deleteApp(app);
process.exit(0);
