/** spec message-one-page R1: old address of the quiet-volunteers page; it opens the one Message volunteers page. */
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function RemindRedirect() {
  const p = useLocalSearchParams();
  return <Redirect href={{ pathname: '/admin/message', params: { ...p, from: 'quiet' } }} />;
}
