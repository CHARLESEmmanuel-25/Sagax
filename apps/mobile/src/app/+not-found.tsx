import { Redirect } from 'expo-router';

/** Unknown path (e.g. the web preview served under another path) → start of the app. */
export default function NotFound() {
  return <Redirect href="/" />;
}
