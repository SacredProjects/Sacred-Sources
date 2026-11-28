import { useEffect, useState } from 'react';
import { SafeAreaView, StatusBar } from 'react-native';
import { supabase } from './src/supabase';
import Login from './src/screens/Login';
import Home from './src/screens/Home';
import Inspection from './src/screens/Inspection';
import Outbox from './src/screens/Outbox';
import type { RequestRow } from './src/db';

type Screen = { name: 'home' } | { name: 'inspect'; request: RequestRow } | { name: 'outbox' };

export default function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  useEffect(() => {
    // getSession reads the stored session, so this works offline once signed in.
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (signedIn === null) return null;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <StatusBar barStyle="dark-content" />
      {!signedIn ? (
        <Login />
      ) : screen.name === 'inspect' ? (
        <Inspection request={screen.request} onDone={() => setScreen({ name: 'home' })} />
      ) : screen.name === 'outbox' ? (
        <Outbox onBack={() => setScreen({ name: 'home' })} />
      ) : (
        <Home onStart={(request) => setScreen({ name: 'inspect', request })} onOutbox={() => setScreen({ name: 'outbox' })} />
      )}
    </SafeAreaView>
  );
}
