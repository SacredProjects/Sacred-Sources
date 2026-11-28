import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { supabase } from '../supabase';
import { t } from '../i18n';
import { Button, s } from '../ui';

// Sign in once with signal; the session then stays on the phone for offline work.
export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  async function go() {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setError(error ? error.message : null);
  }
  return (
    <View style={s.page}>
      <Text style={s.h1}>Sacred Source</Text>
      <TextInput style={s.input} placeholder={t.email} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={s.input} placeholder={t.password} secureTextEntry value={password} onChangeText={setPassword} />
      <Button title={t.signIn} onPress={go} />
      {error && <Text style={s.bad}>{error}</Text>}
    </View>
  );
}
