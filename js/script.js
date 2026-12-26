// Shared UI interactivity for MediCare Hospital (static frontend)
const STORAGE_BOOKINGS_KEY = "medicare_appointments";
const STORAGE_USERS_KEY = "medicare_users";

document.addEventListener("DOMContentLoaded", () => {
  initMobileMenu();
  initScrollSpy();
  initDoctorFilter();
  initPasswordToggles();
  initAppointmentForm();
  initLoginForm();
  initSignupForm();
});

// Mobile navigation toggle
function initMobileMenu() {
  const toggleBtn = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  if (!toggleBtn || !navLinks) return;

  toggleBtn.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("active");
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    toggleBtn.textContent = isOpen ? "✕" : "☰";
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("active");
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.textContent = "☰";
    });
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 640 && navLinks.classList.contains("active")) {
      navLinks.classList.remove("active");
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.textContent = "☰";
    }
  });
}

// Highlight active navigation link while scrolling on the landing page
function initScrollSpy() {
  const sections = document.querySelectorAll("main section[id], div.hero[id]");
  const navAnchors = document.querySelectorAll('#navLinks a[href^="#"]');
  if (!sections.length || !navAnchors.length) return;

  const updateActive = () => {
    const scrollPos = window.scrollY + 120;
    let currentId = "home";

    sections.forEach((section) => {
      if (section.offsetTop <= scrollPos) {
        currentId = section.id;
      }
    });

    navAnchors.forEach((anchor) => {
      const target = anchor.getAttribute("href").slice(1);
      anchor.classList.toggle("active", target === currentId);
    });
  };

  window.addEventListener("scroll", updateActive, { passive: true });
  updateActive();
}

// Filter doctor cards by specialization on index.html
function initDoctorFilter() {
  const filterBtns = document.querySelectorAll(".filter-btn[data-filter]");
  const doctorCards = document.querySelectorAll(".doctor-card[data-specialty]");
  if (!filterBtns.length || !doctorCards.length) return;

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter;

      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      doctorCards.forEach((card) => {
        const match = filter === "all" || card.dataset.specialty === filter;
        card.classList.toggle("hidden", !match);
      });
    });
  });
}

// Show / hide password inputs on login & signup pages
function initPasswordToggles() {
  document.querySelectorAll(".password-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inputId = btn.dataset.target;
      const input = document.getElementById(inputId);
      if (!input) return;

      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      btn.textContent = showing ? "Show" : "Hide";
      btn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
    });
  });
}

// Helpers for inline field validation
function setFieldError(input, message) {
  if (!input) return;
  input.classList.add("input-error");
  const errorEl = document.getElementById(input.id + "Error");
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.add("show");
  }
}

function clearFieldError(input) {
  if (!input) return;
  input.classList.remove("input-error");
  const errorEl = document.getElementById(input.id + "Error");
  if (errorEl) {
    errorEl.textContent = "";
    errorEl.classList.remove("show");
  }
}

function showBanner(bannerEl, type, message) {
  if (!bannerEl) return;
  bannerEl.className = `status-banner show ${type}`;
  bannerEl.textContent = message;
}

function readJsonStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors in static demo mode
  }
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text);
  return div.innerHTML;
}

function formatTime12Hour(time24) {
  if (!time24 || !time24.includes(":")) return time24;
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${hour12}:${mStr} ${period}`;
}

// Appointment booking page logic (client-side demo using localStorage)
function initAppointmentForm() {
  const form = document.getElementById("appointmentForm");
  if (!form) return;

  const nameInput = document.getElementById("patientName");
  const phoneInput = document.getElementById("patientPhone");
  const doctorSelect = document.getElementById("doctorSelect");
  const dateInput = document.getElementById("appointmentDate");
  const timeInput = document.getElementById("appointmentTime");
  const notesInput = document.getElementById("appointmentNotes");
  const confirmationBox = document.getElementById("bookingConfirmation");
  const summaryList = document.getElementById("bookingSummary");
  const bookAnotherBtn = document.getElementById("bookAnotherBtn");
  const clearBookingsBtn = document.getElementById("clearBookingsBtn");

  // Restrict date picker to today or later
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const todayStr = `${yyyy}-${mm}-${dd}`;
  dateInput.min = todayStr;

  // Pre-select doctor if passed via query string (e.g., ?doctor=Dr.+Rahul+(Cardiology))
  const params = new URLSearchParams(window.location.search);
  const doctorParam = params.get("doctor");
  if (doctorParam) {
    const matched = Array.from(doctorSelect.options).find(
      (opt) => opt.value.toLowerCase() === doctorParam.toLowerCase()
    );
    if (matched) {
      doctorSelect.value = matched.value;
    }
  }

  // Clear field errors while editing
  [nameInput, phoneInput, doctorSelect, dateInput, timeInput].forEach((field) => {
    field.addEventListener("input", () => clearFieldError(field));
    field.addEventListener("change", () => clearFieldError(field));
  });

  renderRecentBookings();

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let valid = true;

    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const doctor = doctorSelect.value;
    const date = dateInput.value;
    const time = timeInput.value;
    const notes = notesInput ? notesInput.value.trim() : "";

    if (name.length < 2) {
      setFieldError(nameInput, "Please enter the patient's full name.");
      valid = false;
    }

    if (!/^[0-9+\-\s()]{7,15}$/.test(phone)) {
      setFieldError(phoneInput, "Please enter a valid phone number.");
      valid = false;
    }

    if (!doctor) {
      setFieldError(doctorSelect, "Please select a doctor.");
      valid = false;
    }

    if (!date || date < todayStr) {
      setFieldError(dateInput, "Please choose today or a future date.");
      valid = false;
    }

    if (!time || time < "09:00" || time > "16:00") {
      setFieldError(timeInput, "Please select a time between 9:00 AM and 4:00 PM.");
      valid = false;
    }

    if (!valid) return;

    const refId = `MC-${Math.floor(100000 + Math.random() * 900000)}`;
    const booking = {
      refId,
      name,
      phone,
      doctor,
      date,
      time: formatTime12Hour(time),
      notes,
    };

    const existing = readJsonStorage(STORAGE_BOOKINGS_KEY);
    existing.unshift(booking);
    writeJsonStorage(STORAGE_BOOKINGS_KEY, existing.slice(0, 6));

    summaryList.innerHTML = `
      <li><strong>Reference ID:</strong> ${escapeHtml(booking.refId)}</li>
      <li><strong>Patient:</strong> ${escapeHtml(booking.name)}</li>
      <li><strong>Phone:</strong> ${escapeHtml(booking.phone)}</li>
      <li><strong>Doctor:</strong> ${escapeHtml(booking.doctor)}</li>
      <li><strong>Date &amp; Time:</strong> ${escapeHtml(booking.date)} at ${escapeHtml(booking.time)}</li>
      ${booking.notes ? `<li><strong>Notes:</strong> ${escapeHtml(booking.notes)}</li>` : ""}
    `;

    form.style.display = "none";
    confirmationBox.classList.add("show");
    renderRecentBookings();
  });

  if (bookAnotherBtn) {
    bookAnotherBtn.addEventListener("click", () => {
      form.reset();
      confirmationBox.classList.remove("show");
      form.style.display = "block";
    });
  }

  if (clearBookingsBtn) {
    clearBookingsBtn.addEventListener("click", () => {
      writeJsonStorage(STORAGE_BOOKINGS_KEY, []);
      renderRecentBookings();
    });
  }
}

function renderRecentBookings() {
  const section = document.getElementById("recentBookingsSection");
  const list = document.getElementById("bookingList");
  if (!section || !list) return;

  const bookings = readJsonStorage(STORAGE_BOOKINGS_KEY);
  if (!bookings.length) {
    section.classList.remove("show");
    list.innerHTML = "";
    return;
  }

  section.classList.add("show");
  list.innerHTML = bookings
    .map(
      (b) => `
      <div class="booking-item">
        <p><strong>${escapeHtml(b.refId)}</strong></p>
        <p>Patient: ${escapeHtml(b.name)}</p>
        <p>Doctor: ${escapeHtml(b.doctor)}</p>
        <p>When: ${escapeHtml(b.date)} · ${escapeHtml(b.time)}</p>
      </div>
    `
    )
    .join("");
}

// Login page logic (client-side UI demo)
function initLoginForm() {
  const form = document.getElementById("loginForm");
  if (!form) return;

  const emailInput = document.getElementById("loginEmail");
  const passwordInput = document.getElementById("loginPassword");
  const banner = document.getElementById("loginBanner");

  [emailInput, passwordInput].forEach((field) => {
    field.addEventListener("input", () => clearFieldError(field));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let valid = true;

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError(emailInput, "Please enter a valid email address.");
      valid = false;
    }

    if (password.length < 6) {
      setFieldError(passwordInput, "Password must be at least 6 characters.");
      valid = false;
    }

    if (!valid) return;

    const users = readJsonStorage(STORAGE_USERS_KEY);
    const matched = users.find((u) => u.email === email && u.password === password);

    if (users.length > 0 && !matched) {
      showBanner(
        banner,
        "error",
        "Email or password did not match a saved demo account. Please try again or create a new account."
      );
      return;
    }

    const displayName = matched ? matched.name : "Guest";
    showBanner(
      banner,
      "success",
      `Welcome, ${displayName}! Redirecting you to the appointment booking page...`
    );

    setTimeout(() => {
      window.location.href = "appointment.html";
    }, 900);
  });
}

// Signup page logic (client-side UI demo)
function initSignupForm() {
  const form = document.getElementById("signupForm");
  if (!form) return;

  const nameInput = document.getElementById("signupName");
  const emailInput = document.getElementById("signupEmail");
  const phoneInput = document.getElementById("signupPhone");
  const passwordInput = document.getElementById("signupPassword");
  const banner = document.getElementById("signupBanner");

  [nameInput, emailInput, phoneInput, passwordInput].forEach((field) => {
    field.addEventListener("input", () => clearFieldError(field));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let valid = true;

    const name = nameInput.value.trim();
    const email = emailInput.value.trim().toLowerCase();
    const phone = phoneInput.value.trim();
    const password = passwordInput.value;

    if (name.length < 2) {
      setFieldError(nameInput, "Please enter your full name.");
      valid = false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError(emailInput, "Please enter a valid email address.");
      valid = false;
    }

    if (!/^[0-9+\-\s()]{7,15}$/.test(phone)) {
      setFieldError(phoneInput, "Please enter a valid phone number.");
      valid = false;
    }

    if (password.length < 6) {
      setFieldError(passwordInput, "Password must be at least 6 characters.");
      valid = false;
    }

    if (!valid) return;

    const users = readJsonStorage(STORAGE_USERS_KEY);
    if (users.some((u) => u.email === email)) {
      showBanner(
        banner,
        "error",
        "An account with this email already exists in this browser. Please log in instead."
      );
      return;
    }

    users.push({ name, email, phone, password });
    writeJsonStorage(STORAGE_USERS_KEY, users);

    showBanner(
      banner,
      "success",
      `Account created for ${name}! (Demo mode stored locally in your browser.) Redirecting to login...`
    );
    form.reset();

    setTimeout(() => {
      window.location.href = "login.html";
    }, 1100);
  });
}
