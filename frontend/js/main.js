// frontend/js/main.js
const API_URL = 'http://localhost:3000/api';
let googleProcessing = false;
let loginAuthContext = null;

function getGoogleClientId() {
  const meta = document.querySelector("meta[name='google-client-id']");
  const value = meta?.getAttribute('content')?.trim();
  return value && value !== 'YOUR_GOOGLE_CLIENT_ID' ? value : '';
}

function setupBackgroundSlider(rootSelector, slideSelector, cycleDuration = 9000) {
  const root = document.querySelector(rootSelector);
  if (!root) return;

  const slides = Array.from(root.querySelectorAll(slideSelector));
  if (slides.length <= 1) return;

  let index = 0;

  setInterval(() => {
    const current = slides[index];
    index = (index + 1) % slides.length;
    const next = slides[index];

    current.classList.remove('active');
    current.classList.add('prev');

    next.classList.remove('prev');
    next.classList.add('active');

    setTimeout(() => {
      current.classList.remove('prev');
    }, 1800);
  }, cycleDuration);
}

function parseAllowedRoles(value) {
  if (!value) return [];
  return value
    .split(',')
    .map((role) => role.trim())
    .filter(Boolean);
}

function getStoredUser() {
  const raw = localStorage.getItem('currentUser');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.warn('[Auth] Failed to parse stored currentUser:', err);
    localStorage.removeItem('currentUser');
    return null;
  }
}

function validateIdentifier(value, type) {
  if (type === 'email') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }
  if (type === 'mobile') {
    return /^\+?[0-9]{7,15}$/.test(value.replace(/[\s-]/g, ''));
  }
  return /^[A-Za-z0-9_\.\-]{3,}$/i.test(value);
}

document.addEventListener('DOMContentLoaded', () => {
  setupHomeSlider();
  setupLoginFlows();
  setupBackgroundSlider('.login-background', '.login-background__slide');
  setupBackgroundSlider('.dashboard-background', '.dashboard-background__slide', 12000);
});

function setupHomeSlider() {
  const slider = document.getElementById('heroSlider');
  if (!slider) return;

  const slides = Array.from(slider.querySelectorAll('.slide'));
  if (slides.length === 0) {
    console.warn('[Slider] No .slide elements found inside #heroSlider.');
    return;
  }

  let prevBtn = slider.querySelector('.prev');
  let nextBtn = slider.querySelector('.next');
  if (!prevBtn) {
    prevBtn = document.createElement('button');
    prevBtn.className = 'nav prev';
    prevBtn.setAttribute('aria-label', 'Previous slide');
    prevBtn.textContent = '‹';
    slider.appendChild(prevBtn);
  }
  if (!nextBtn) {
    nextBtn = document.createElement('button');
    nextBtn.className = 'nav next';
    nextBtn.setAttribute('aria-label', 'Next slide');
    nextBtn.textContent = '›';
    slider.appendChild(nextBtn);
  }

  let dotsContainer = slider.querySelector('.dots');
  if (!dotsContainer) {
    dotsContainer = document.createElement('div');
    dotsContainer.className = 'dots';
    dotsContainer.setAttribute('aria-label', 'Slider pagination');
    slider.appendChild(dotsContainer);
  }

  dotsContainer.innerHTML = '';
  slides.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'dot';
    dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
    dot.addEventListener('click', () => goTo(i, true));
    dotsContainer.appendChild(dot);
  });

  const dots = Array.from(dotsContainer.querySelectorAll('.dot'));
  let current = 0;
  const intervalMs = 5000;
  let timer = null;

  function updateUI() {
    slides.forEach((s, i) => s.classList.toggle('active', i === current));
    dots.forEach((d, i) => d.classList.toggle('active', i === current));
  }

  function goTo(index, userAction = false) {
    current = (index + slides.length) % slides.length;
    updateUI();
    if (userAction) startAuto();
  }

  function next() {
    goTo(current + 1);
  }

  function prev() {
    goTo(current - 1);
  }

  function startAuto() {
    stopAuto();
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) {
      timer = setInterval(next, intervalMs);
    }
  }

  function stopAuto() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  nextBtn.addEventListener('click', () => next());
  prevBtn.addEventListener('click', () => prev());

  slider.addEventListener('mouseenter', stopAuto);
  slider.addEventListener('mouseleave', startAuto);

  let startX = 0;
  slider.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    stopAuto();
  }, { passive: true });

  slider.addEventListener('touchend', (e) => {
    const endX = e.changedTouches[0].clientX;
    const diff = endX - startX;
    if (Math.abs(diff) > 40) {
      if (diff < 0) next();
      else prev();
    }
    startAuto();
  });

  window.addEventListener('blur', stopAuto);
  window.addEventListener('focus', startAuto);

  console.log(`[Slider] Initializing with ${slides.length} slides.`);
  goTo(0);
  startAuto();
}

function setupLoginFlows() {
  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;

  const registerBox = document.getElementById('registerBox');
  const loginBox = loginForm.closest('.login-box');
  const registerForm = document.getElementById('registerForm');
  const showRegister = document.getElementById('showRegister');
  const showLogin = document.getElementById('showLogin');
  const googleLoginContainer = document.getElementById('googleBtnContainer');
  const googleRegisterContainer = document.getElementById('googleRegisterBtnContainer');
  const demoButtons = document.querySelectorAll('.demo-btn');
  const loginValueInput = document.getElementById('loginValue');
  const passwordInput = loginForm.querySelector('#password');
  const loginChoiceButtons = loginForm.querySelectorAll('.choice-btn');
  const loginError = document.getElementById('loginError');
  const redirectTarget = loginForm.dataset.redirect || 'dashboard.html';
  const allowedRoles = parseAllowedRoles(loginForm.dataset.allowedRoles);
  const portal = loginForm.dataset.portal || 'generic';

  loginAuthContext = { redirect: redirectTarget, allowedRoles, portal };

  setupGoogleSignIn(googleLoginContainer, googleRegisterContainer);

  const loginTypeConfig = {
    username: {
      label: 'Username',
      placeholder: 'e.g., admin',
      autocomplete: 'username'
    },
    email: {
      label: 'Email address',
      placeholder: 'you@example.com',
      autocomplete: 'email'
    },
    mobile: {
      label: 'Mobile number',
      placeholder: 'e.g., +1 555 123 4567',
      autocomplete: 'tel'
    }
  };

  const setLoginType = (type) => {
    if (!loginTypeConfig[type]) return;
    loginForm.dataset.loginType = type;
    loginChoiceButtons.forEach((btn) => {
      const isActive = btn.dataset.loginType === type;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    const config = loginTypeConfig[type];
    const label = document.getElementById('loginValueLabel');
    if (label) label.textContent = config.label;
    loginValueInput.placeholder = config.placeholder;
    loginValueInput.setAttribute('autocomplete', config.autocomplete);
    loginValueInput.value = '';
    clearLoginError();
  };

  const showLoginError = (message) => {
    if (!loginError) return;
    loginError.textContent = message;
    loginError.classList.add('active');
    loginValueInput.classList.add('input-error');
  };

  const clearLoginError = () => {
    if (!loginError) return;
    loginError.textContent = '';
    loginError.classList.remove('active');
    loginValueInput.classList.remove('input-error');
  };

  loginChoiceButtons.forEach((btn) => {
    btn.addEventListener('click', () => setLoginType(btn.dataset.loginType));
  });

  const initialType = loginForm.dataset.loginType || 'username';
  setLoginType(initialType);

  showRegister?.addEventListener('click', (e) => {
    e.preventDefault();
    if (loginBox) loginBox.hidden = true;
    if (registerBox) registerBox.hidden = false;
  });

  showLogin?.addEventListener('click', (e) => {
    e.preventDefault();
    if (registerBox) registerBox.hidden = true;
    if (loginBox) loginBox.hidden = false;
  });

  if (demoButtons.length && loginValueInput && passwordInput) {
    const demoProfiles = {
      staff: { username: 'admin', password: 'admin123' },
      passenger: { username: 'passenger1', password: 'pass123' }
    };

    demoButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.demoUser;
        const creds = demoProfiles[key];
        if (!creds) return;

        if (registerBox) registerBox.hidden = true;
        if (loginBox) loginBox.hidden = false;

        setLoginType('username');
        loginValueInput.value = creds.username;
        passwordInput.value = creds.password;

        if (typeof loginForm.requestSubmit === 'function') {
          loginForm.requestSubmit();
        } else {
          loginForm.submit();
        }
      });
    });
  }

  const resumeUser = getStoredUser();
  if (resumeUser) {
    if (!allowedRoles.length || allowedRoles.includes(resumeUser.role)) {
      window.location.href = redirectTarget;
    } else {
      alert('You are already signed in with a different role. Redirecting to portal selector.');
      window.location.href = 'login.html';
    }
    return;
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    clearLoginError();

    const formData = new FormData(loginForm);
    const identifier = formData.get('identifier')?.toString().trim() || '';
    const password = formData.get('password')?.toString() || '';
    const type = loginForm.dataset.loginType || 'username';

    if (!identifier || !password) {
      showLoginError('Please enter your details and password.');
      return;
    }

    if (!validateIdentifier(identifier, type)) {
      const message = type === 'email'
        ? 'Please enter a valid email address.'
        : type === 'mobile'
          ? 'Please enter a valid mobile number including country code.'
          : 'Usernames can include letters, numbers, underscores, and must be at least 3 characters.';
      showLoginError(message);
      return;
    }

    const payload = { identifier, type, password };

    const submitBtn = loginForm.querySelector("button[type='submit']");
    setLoading(submitBtn, true, 'Logging in…');

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Login failed');
      }

      const user = result.user;
      if (!user) {
        throw new Error('Unable to read user details from server response.');
      }

      if (allowedRoles.length && !allowedRoles.includes(user.role)) {
        localStorage.removeItem('currentUser');
        throw new Error('This portal is restricted. Please use the correct login page for your role.');
      }

      localStorage.setItem('currentUser', JSON.stringify(user));
      alert('✅ Login successful!');
      window.location.href = redirectTarget;
    } catch (error) {
      showLoginError(error.message);
    } finally {
      setLoading(submitBtn, false);
    }
  });

  registerForm?.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(registerForm);
    const password = formData.get('password')?.toString() || '';
    const confirmPassword = formData.get('confirmPassword')?.toString() || '';

    if (password !== confirmPassword) {
      alert('❌ Passwords do not match.');
      return;
    }

    const payload = {
      username: formData.get('username')?.toString().trim() || '',
      password,
      email: formData.get('email')?.toString().trim() || null,
      mobile: formData.get('mobile')?.toString().trim() || null
    };

    if (!payload.username || !payload.password) {
      alert('❌ Please fill in all fields.');
      return;
    }

    const submitBtn = registerForm.querySelector("button[type='submit']");
    setLoading(submitBtn, true, 'Registering…');

    try {
      const response = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Registration failed');
      }

      alert('✅ Registration successful! You can now log in.');
      registerForm.reset();
      if (registerBox) registerBox.hidden = true;
      if (loginBox) loginBox.hidden = false;
    } catch (error) {
      alert(`❌ ${error.message}`);
    } finally {
      setLoading(submitBtn, false);
    }
  });
}

function setLoading(button, isLoading, loadingText) {
  if (!button) return;

  if (!button.dataset.defaultText) {
    button.dataset.defaultText = button.textContent.trim();
  }

  button.disabled = !!isLoading;
  if (isLoading && loadingText) {
    button.textContent = loadingText;
  } else {
    button.textContent = button.dataset.defaultText;
  }
}

function setupGoogleSignIn(loginContainer, registerContainer) {
  if (!loginContainer && !registerContainer) return;

  const clientId = getGoogleClientId();
  if (!clientId) {
    console.warn('[Auth] Google client ID missing.');
    return;
  }

  const containers = [loginContainer, registerContainer].filter(Boolean);
  const setBusy = (flag) => containers.forEach((c) => setContainerLoading(c, flag));

  const init = () => {
    const googleId = window.google?.accounts?.id;
    if (!googleId) {
      console.warn('[Auth] Google Identity Services unavailable.');
      return;
    }

    googleId.initialize({
      client_id: clientId,
      callback: ({ credential }) => handleGoogleCredential(credential, setBusy)
    });

    if (loginContainer) renderGoogleButton(loginContainer, 'signin');
    if (registerContainer) renderGoogleButton(registerContainer, 'signup');

    try {
      googleId.prompt();
    } catch (_) {
      /* noop */
    }
  };

  if (window.google?.accounts?.id) {
    init();
  } else {
    window.addEventListener('load', init, { once: true });
  }
}

function renderGoogleButton(container, variant) {
  if (!container) return;

  if (!container.dataset.googleButtonBound) {
    container.addEventListener('click', () => {
      container.dataset.googleActive = 'true';
    }, { capture: true });
    container.dataset.googleButtonBound = 'true';
  }

  container.innerHTML = '';
  try {
    window.google.accounts.id.renderButton(container, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: variant === 'signup' ? 'signup_with' : 'signin_with',
      width: 260
    });
  } catch (err) {
    console.warn('[Auth] Failed to render Google button:', err?.message || err);
  }
}

async function handleGoogleCredential(credential, setBusy) {
  if (!credential || googleProcessing) return;

  googleProcessing = true;
  setBusy?.(true);

  try {
    const response = await fetch(`${API_URL}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential })
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Google sign-in failed');
    }

    const user = result.user;
    if (!user) {
      throw new Error('Unable to read user details from Google login response.');
    }

    const context = loginAuthContext || { redirect: 'dashboard.html', allowedRoles: [] };
    if (context.allowedRoles.length && !context.allowedRoles.includes(user.role)) {
      localStorage.removeItem('currentUser');
      alert('⚠️ This portal is restricted for your role. Redirecting to the portal selector.');
      window.location.href = 'login.html';
      return;
    }

    localStorage.setItem('currentUser', JSON.stringify(user));
    alert('✅ Signed in with Google!');
    window.location.href = context.redirect;
  } catch (error) {
    alert(`❌ ${error.message}`);
  } finally {
    setBusy?.(false);
    googleProcessing = false;
  }
}

function setContainerLoading(container, isLoading) {
  if (!container) return;
  container.dataset.loading = isLoading ? 'true' : 'false';
  container.style.pointerEvents = isLoading ? 'none' : 'auto';
  container.style.opacity = isLoading ? '0.6' : '';
}