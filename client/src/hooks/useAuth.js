import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Manages Supabase session state, password-recovery events, and auth actions.
export function useAuth() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  return {
    supabase,
    session,
    authReady,
    passwordRecovery,
    finishPasswordRecovery: () => setPasswordRecovery(false),
    signOut: () => supabase?.auth.signOut()
  };
}
