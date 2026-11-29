const AuthPage = {
  init() {
    const form = document.getElementById('authForm');
    const message = document.getElementById('authMessage');
    const showMessage = (text, isError = false) => {
      message.textContent = text;
      message.className = isError ? 'auth-message error' : 'auth-message';
    };

    supabaseClient.auth.getSession().then(({ data }) => {
      if (data.session) window.location.replace('index.html');
    });

    document.querySelectorAll('[data-auth-mode]').forEach(button => {
      button.addEventListener('click', () => {
        const signup = button.dataset.authMode === 'signup';
        document.getElementById('nameField').hidden = !signup;
        document.getElementById('authSubmit').textContent = signup ? 'Create account' : 'Login';
        document.getElementById('forgotPasswordLink').hidden = signup;
        document.getElementById('password').autocomplete = signup ? 'new-password' : 'current-password';
        document.getElementById('authTitle').textContent = signup ? 'Create your account' : 'Welcome back';
        document.querySelectorAll('[data-auth-mode]').forEach(b => b.classList.toggle('active', b === button));
        form.dataset.mode = signup ? 'signup' : 'login';
        showMessage('');
      });
    });

    document.getElementById('forgotPasswordLink').addEventListener('click', async () => {
      const email = document.getElementById('email').value.trim();
      if (!email) {
        showMessage('Enter your registered email address first.', true);
        document.getElementById('email').focus();
        return;
      }
      const button = document.getElementById('forgotPasswordLink');
      button.disabled = true;
      showMessage('Sending password reset email...');
      try {
        const redirectTo = `${window.location.origin}${window.location.pathname.replace(/[^/]*$/, '')}reset-password.html`;
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        showMessage('If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder.');
      } catch (error) {
        showMessage(error.message || 'Could not send reset email. Please try again.', true);
      } finally {
        button.disabled = false;
      }
    });

    document.querySelectorAll('[data-toggle-password]').forEach(button => {
      button.addEventListener('click', () => {
        const input = document.getElementById(button.dataset.togglePassword);
        const reveal = input.type === 'password';
        input.type = reveal ? 'text' : 'password';
        button.textContent = reveal ? 'Hide' : 'Show';
        button.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
        button.setAttribute('aria-pressed', String(reveal));
      });
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const mode = form.dataset.mode || 'login';
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const name = document.getElementById('fullName').value.trim();
      const submit = document.getElementById('authSubmit');
      submit.disabled = true;
      showMessage('Please wait...');
      try {
        let result;
        if (mode === 'signup') {
          if (!name) throw new Error('Please enter your name.');
          result = await supabaseClient.auth.signUp({ email, password, options: { data: { full_name: name } } });
        } else {
          result = await supabaseClient.auth.signInWithPassword({ email, password });
        }
        if (result.error) throw result.error;
        if (result.data.session) {
          window.location.replace('index.html');
        } else {
          showMessage('Account created. Check your email to confirm your address, then log in.');
        }
      } catch (error) {
        showMessage(error.message || 'Authentication failed.', true);
      } finally {
        submit.disabled = false;
      }
    });
  }
};
AuthPage.init();
