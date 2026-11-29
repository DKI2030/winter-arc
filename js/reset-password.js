const ResetPasswordPage = {
  async init() {
    const form = document.getElementById('resetPasswordForm');
    const message = document.getElementById('resetMessage');
    const submit = document.getElementById('resetSubmit');
    const showMessage = (text, isError = false) => {
      message.textContent = text;
      message.className = isError ? 'auth-message error' : 'auth-message';
    };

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

    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error || !session) {
      showMessage('This reset link is invalid or expired. Request a new password reset email.', true);
      submit.disabled = true;
      return;
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const password = document.getElementById('newPassword').value;
      const confirm = document.getElementById('confirmPassword').value;
      if (password.length < 8) { showMessage('Password must be at least 8 characters.', true); return; }
      if (password !== confirm) { showMessage('Passwords do not match.', true); return; }
      submit.disabled = true;
      showMessage('Updating password...');
      try {
        const { error: updateError } = await supabaseClient.auth.updateUser({ password });
        if (updateError) throw updateError;
        showMessage('Password updated successfully. You can now log in with your new password.');
        await supabaseClient.auth.signOut();
        form.reset();
        setTimeout(() => window.location.replace('login.html'), 1800);
      } catch (err) {
        showMessage(err.message || 'Could not update password. Request a new reset link.', true);
        submit.disabled = false;
      }
    });
  }
};
ResetPasswordPage.init();
