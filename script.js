const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const parallaxItems = [...document.querySelectorAll('.parallax')];
const scrollSections = [...document.querySelectorAll('main > section')];
const header = document.getElementById('siteHeader');
const progressBar = document.getElementById('progressBar');
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
const modal = document.getElementById('bookingModal');
const modalClose = document.getElementById('modalClose');
const bookingForm = document.getElementById('bookingForm');

// Scroll-ride elements
const slideJourney = document.querySelector('.slide-journey');
const slideSticky = document.querySelector('.slide-sticky');
const slideWorld = document.getElementById('slideWorld');
const motionPath = document.getElementById('rideMotionPath');
const slideRider = document.getElementById('slideRider');
const slideSplashes = document.getElementById('slideSplashes');
const slidePercent = document.getElementById('slidePercent');
const slideChapters = [...document.querySelectorAll('.slide-chapter')];

let ticking = false;
let lastScrollY = window.scrollY;
let smoothedSpeed = 0;
let pathLength = motionPath?.getTotalLength() || 0;

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothstep = (edge0, edge1, value) => {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const x = clamp((value - edge0) / (edge1 - edge0));
  return x * x * (3 - 2 * x);
};

function sectionProgress(element) {
  const rect = element.getBoundingClientRect();
  const travel = rect.height + window.innerHeight;
  return clamp((window.innerHeight - rect.top) / travel);
}

function updateGeneralParallax() {
  parallaxItems.forEach((item) => {
    const anchor = item.closest('section, article') || item;
    const progress = sectionProgress(anchor);
    const speed = Number(item.dataset.speed || 0);
    const rotate = Number(item.dataset.rotate || 0);
    const distance = (0.5 - progress) * speed * 520;

    item.style.setProperty('--parallax-y', `${distance.toFixed(2)}px`);
    item.style.setProperty('--parallax-rotate', `${rotate}deg`);
  });

  scrollSections.forEach((section) => {
    section.style.setProperty('--section-progress', sectionProgress(section).toFixed(4));
  });
}

function updateSlideJourney(scrollY) {
  if (!slideJourney || !motionPath || !slideRider || !pathLength || prefersReducedMotion) return;

  const rect = slideJourney.getBoundingClientRect();
  const scrollableDistance = Math.max(1, slideJourney.offsetHeight - window.innerHeight);
  const progress = clamp(-rect.top / scrollableDistance);
  const active = rect.bottom > 0 && rect.top < window.innerHeight;

  if (!active) return;

  // Scroll speed adds a small burst of visual energy without changing progress.
  const rawSpeed = Math.abs(scrollY - lastScrollY) / Math.max(1, window.innerHeight * 0.055);
  smoothedSpeed += (clamp(rawSpeed, 0, 1) - smoothedSpeed) * 0.24;

  slideSticky.style.setProperty('--slide-progress', progress.toFixed(5));
  slideSticky.style.setProperty('--slide-speed', smoothedSpeed.toFixed(4));
  slidePercent.textContent = String(Math.round(progress * 100)).padStart(2, '0');

  // Ease the opening slightly, then let the rider accelerate naturally.
  const rideProgress = 0.015 + (0.965 * (progress < 0.2
    ? smoothstep(0, 0.2, progress) * 0.2
    : 0.2 + (progress - 0.2)));
  const lengthAtProgress = clamp(rideProgress) * pathLength;
  const point = motionPath.getPointAtLength(lengthAtProgress);
  const pointAhead = motionPath.getPointAtLength(Math.min(pathLength, lengthAtProgress + 3));
  const angle = Math.atan2(pointAhead.y - point.y, pointAhead.x - point.x) * 180 / Math.PI;
  const riderLean = Math.sin(progress * Math.PI * 8) * (2 + smoothedSpeed * 4);

  slideRider.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${angle + riderLean})`);
  const launchFade = smoothstep(0.018, 0.07, progress);
  const landingFade = 1 - smoothstep(0.955, 1, progress);
  slideRider.style.opacity = String(clamp(launchFade * landingFade));

  // Water droplets travel just behind the raft and spread more at higher speed.
  if (slideSplashes) {
    slideSplashes.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${angle})`);
    [...slideSplashes.children].forEach((drop, index) => {
      const phase = progress * 22 + index * 1.7;
      const spread = 18 + smoothedSpeed * 28;
      drop.setAttribute('cx', String(-40 - index * 12 - Math.sin(phase) * 10));
      drop.setAttribute('cy', String(Math.cos(phase * 1.23) * spread));
      drop.style.opacity = String(clamp(launchFade * (0.35 + smoothedSpeed * 0.8 - index * 0.05)));
      drop.setAttribute('r', String(4 + ((index * 3) % 8) + smoothedSpeed * 4));
    });
  }

  // The entire slide subtly drifts and zooms, creating a camera-follow effect.
  const normalizedX = point.x / 941;
  const normalizedY = point.y / 1672;
  const cameraX = (0.53 - normalizedX) * 86 + Math.sin(progress * Math.PI * 2.2) * 10;
  const cameraY = 74 - normalizedY * 430;
  const cameraScale = 0.91 + progress * 0.035 + smoothedSpeed * 0.014;
  slideWorld.style.transform = `translate3d(calc(-50% + ${cameraX.toFixed(2)}px), calc(-50% + ${cameraY.toFixed(2)}px), 0) scale(${cameraScale.toFixed(4)})`;

  slideChapters.forEach((chapter) => {
    const start = Number(chapter.dataset.slideStart || 0);
    const end = Number(chapter.dataset.slideEnd || 1);
    const band = Math.min(0.07, Math.max(0.025, (end - start) * 0.28));
    const enter = start === 0 ? 1 : smoothstep(start, start + band, progress);
    const exit = end === 1 ? 1 : 1 - smoothstep(end - band, end, progress);
    const opacity = clamp(enter * exit);
    const lift = (1 - opacity) * 48;

    chapter.style.opacity = opacity.toFixed(3);
    chapter.classList.toggle('is-active', opacity > 0.025);
    if (chapter.classList.contains('chapter-splash')) {
      const splashX = window.innerWidth <= 680 ? '0' : '-50%';
      chapter.style.transform = `translate3d(${splashX}, ${lift.toFixed(1)}px, 0) scale(${(0.94 + opacity * 0.06).toFixed(3)})`;
    } else {
      chapter.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0) rotate(${((1 - opacity) * -2).toFixed(2)}deg)`;
    }
  });
}

function updateScrollEffects() {
  const scrollY = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  progressBar.style.width = `${docHeight > 0 ? (scrollY / docHeight) * 100 : 0}%`;
  header.classList.toggle('scrolled', scrollY > 70);

  if (!prefersReducedMotion) {
    updateGeneralParallax();
    updateSlideJourney(scrollY);
  }

  lastScrollY = scrollY;
  ticking = false;
}

function requestScrollUpdate() {
  if (!ticking) {
    requestAnimationFrame(updateScrollEffects);
    ticking = true;
  }
}

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in-view');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.14, rootMargin: '0px 0px -4% 0px' });

document.querySelectorAll('.reveal, [data-ride]').forEach((el) => revealObserver.observe(el));

menuToggle.addEventListener('click', () => {
  const open = menuToggle.classList.toggle('active');
  mainNav.classList.toggle('open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
});

document.querySelectorAll('.main-nav a').forEach((link) => {
  link.addEventListener('click', () => {
    menuToggle.classList.remove('active');
    mainNav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
  });
});

function openBooking() {
  if (typeof modal.showModal === 'function') modal.showModal();
  else modal.setAttribute('open', '');
  document.body.classList.add('modal-open');
}

function closeBooking() {
  modal.close?.();
  modal.removeAttribute('open');
  document.body.classList.remove('modal-open');
}

document.querySelectorAll('.open-booking').forEach((button) => button.addEventListener('click', openBooking));
modalClose.addEventListener('click', closeBooking);
modal.addEventListener('click', (event) => {
  const rect = modal.getBoundingClientRect();
  const outside = event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  if (outside) closeBooking();
});

bookingForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(bookingForm);
  const message = [
    'Hello Chhab Chhaba Chhab Water Fun Park!',
    'I would like to enquire about a visit.',
    `Name: ${data.get('name')}`,
    `Phone: ${data.get('phone')}`,
    `Date: ${data.get('date')}`,
    `Guests: ${data.get('guests')}`
  ].join('\n');
  window.open(`https://wa.me/919904980234?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  closeBooking();
});

// Soft cursor tilt on the hero sticker for an extra tactile feel.
const sticker = document.querySelector('.hero-sticker');
if (!prefersReducedMotion && sticker && window.matchMedia('(pointer:fine)').matches) {
  window.addEventListener('pointermove', (event) => {
    const x = (event.clientX / window.innerWidth - 0.5) * 12;
    const y = (event.clientY / window.innerHeight - 0.5) * 12;
    sticker.style.margin = `${y}px ${-x}px 0 0`;
  });
}

window.addEventListener('scroll', requestScrollUpdate, { passive: true });
window.addEventListener('resize', () => {
  pathLength = motionPath?.getTotalLength() || pathLength;
  requestScrollUpdate();
});
document.getElementById('year').textContent = new Date().getFullYear();
updateScrollEffects();
