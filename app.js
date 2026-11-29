const page = document.body.dataset.page;
const header = document.querySelector('#site-header');
const footer = document.querySelector('#site-footer');

const brand = '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>[AppName]<small>PEOPLE, PRESENT.</small></span>';

header.innerHTML = `
  <div class="announcement">A little more clarity for your workday <a href="index.html#product">Explore the platform <span>↗</span></a></div>
  <header class="site-header"><nav class="wrap nav" aria-label="Main navigation">
    <a class="brand" href="index.html" aria-label="[AppName] home">${brand}</a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-links" aria-label="Toggle navigation"><span></span><span></span></button>
    <div class="nav-links" id="nav-links">
      <details class="nav-dropdown"><summary>Product</summary><div class="dropdown-menu"><span>THE PLATFORM</span><a href="index.html#capture"><b>Attendance</b><small>Check in with confidence</small></a><a href="index.html#manage"><b>Shifts &amp; leave</b><small>Make managing easier</small></a><a href="index.html#insights"><b>Reports &amp; payroll</b><small>Turn hours into insights</small></a><a href="index.html#integrations"><b>Integrations</b><small>Connect your workflow</small></a></div></details>
      <details class="nav-dropdown"><summary>Solutions</summary><div class="dropdown-menu"><span>BUILT FOR YOUR TEAM</span><a href="index.html#solutions"><b>By role</b><small>Owners, HR, operations and finance</small></a><a href="demo.html"><b>By industry</b><small>Schools, retail, healthcare and more</small></a></div></details>
      <a href="pricing.html" ${page === 'pricing' ? 'aria-current="page"' : ''}>Pricing</a><a href="index.html#customers">Customers</a>
      <details class="nav-dropdown"><summary>Resources</summary><div class="dropdown-menu"><span>EXPLORE</span><a href="index.html#calculator"><b>ROI calculator</b><small>See what time could be worth</small></a><a href="index.html#faq"><b>Frequently asked questions</b><small>Get the details</small></a><a href="demo.html#product-tour"><b>Product tour</b><small>Get to know the platform</small></a></div></details>
      <a class="nav-demo button button-primary no-shimmer" href="demo.html">Book a Demo <span>↗</span></a>
    </div>
  </nav></header>`;

footer.innerHTML = `
  <footer class="footer"><div class="wrap"><div class="footer-main"><div class="footer-about"><a class="brand brand-light" href="index.html">${brand}</a><p>A little more clarity. A lot more possibility. Make every workday work better.</p><span>Made for teams everywhere.</span></div><div><h3>EXPLORE</h3><a href="index.html#product">Product</a><a href="index.html#solutions">Solutions</a><a href="pricing.html">Pricing</a><a href="index.html#customers">Customers</a></div><div><h3>RESOURCES</h3><a href="index.html#calculator">ROI calculator</a><a href="index.html#faq">FAQs</a><a href="demo.html#product-tour">Product tour</a><a href="demo.html">Contact us</a></div><div><h3>STAY IN THE LOOP</h3><p>Thoughtful updates for better workdays.</p><form id="newsletter-form"><label class="sr-only" for="newsletter-email">Your email address</label><div class="newsletter"><input id="newsletter-email" type="email" placeholder="Your email address" required><button aria-label="Subscribe" type="submit">↗</button></div><small id="newsletter-message" role="status">Newsletter signup is not connected yet.</small></form><p class="footer-address">Address and WhatsApp details coming soon.</p></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} [AppName]. All rights reserved.</span><span>Privacy policy &amp; terms coming soon.</span><a href="demo.html">Let's talk ↗</a></div></div></footer>
  <button class="whatsapp-placeholder" type="button" aria-label="WhatsApp chat information">◌ <span>WhatsApp</span></button><div class="chat-message" role="status" hidden>WhatsApp chat is not connected yet. Contact details are coming soon.</div>
  <div class="mobile-cta"><span>Better workdays start here.</span><a href="demo.html" class="button button-primary no-shimmer">Book a Demo ↗</a></div>`;

const finalCta = document.querySelector('#final-cta');
if (finalCta) finalCta.innerHTML = `<section class="final-cta"><div class="wrap final-inner"><div><span class="kicker">LET'S GET STARTED</span><h2>Make time for<br><em>what matters.</em></h2><p>A better workday is closer than you think. Let's make it happen together.</p></div><div><a href="demo.html" class="button button-primary">Book a Demo <span>↗</span></a><small>No hardware needed. Just a better way to work.</small></div></div></section>`;

const menuToggle = document.querySelector('.menu-toggle');
menuToggle.addEventListener('click', () => {
  const open = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!open));
  document.querySelector('#nav-links').classList.toggle('is-open', !open);
});
document.querySelectorAll('.nav-dropdown').forEach(dropdown => {
  dropdown.addEventListener('toggle', () => {
    if (dropdown.open) document.querySelectorAll('.nav-dropdown').forEach(other => { if (other !== dropdown) other.open = false; });
  });
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.nav-dropdown').forEach(item => { item.open = false; });
    menuToggle.setAttribute('aria-expanded', 'false');
    document.querySelector('#nav-links').classList.remove('is-open');
  }
});
document.querySelector('#newsletter-form').addEventListener('submit', event => {
  event.preventDefault();
  document.querySelector('#newsletter-message').textContent = 'Signup is not connected yet. No email was sent or saved.';
});
document.querySelector('.whatsapp-placeholder').addEventListener('click', () => {
  const message = document.querySelector('.chat-message');
  message.hidden = !message.hidden;
});

const plans = [
  { name: 'Starter', intro: 'For small teams getting started.', price: 8, minimum: 99, features: ['Up to 25 staff, 1 location', 'GPS + selfie check-in', 'Basic shifts and leave approvals', 'Basic reports', 'Email support', '14-day free trial'] },
  { name: 'Business', intro: 'For growing teams doing more.', price: 15, minimum: 399, features: ['Everything in Starter', 'Unlimited locations', 'QR / kiosk and offline mode', 'Advanced shifts and overtime', 'Payroll exports', 'SMS / WhatsApp alerts', 'Roles and custom branding', 'Priority support + onboarding call'] },
  { name: 'Enterprise', intro: 'For complex teams and bigger plans.', features: ['Everything in Business', 'API, SSO and biometric integration', 'Custom integrations', 'Dedicated account manager', 'Training and 99.9% SLA', 'Audit logs', 'Optional private cloud'] }
];
let billing = 'monthly';
let currency = 'GHS';
function money(value) {
  const converted = currency === 'USD' ? value / 15 : value;
  return `${currency === 'GHS' ? 'GHS' : '$'} ${new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(converted)}`;
}
function renderPricing(target, preview = false) {
  const factor = billing === 'annual' ? 10 / 12 : 1;
  target.innerHTML = `<div class="three-grid pricing-grid">${plans.map(plan => `<article class="price-card ${plan.name === 'Business' ? 'popular' : ''}">${plan.name === 'Business' ? '<div class="popular-label">★ &nbsp; MOST POPULAR</div>' : ''}<div class="price-card-inner"><span class="plan-name">${plan.name}</span><p>${plan.intro}</p><div class="price">${plan.price ? `<strong>${money(plan.price * factor)}</strong><span> / staff / month</span>` : '<strong>Let’s talk</strong>'}</div><small class="price-min">${plan.minimum ? `${money(plan.minimum * factor)} minimum / month${billing === 'annual' ? ', billed annually' : ''}` : 'A plan built around your team'}</small><a class="button ${plan.name === 'Business' ? 'button-primary no-shimmer' : 'button-outline'} plan-button" href="demo.html">${plan.name === 'Enterprise' ? 'Talk to sales' : plan.name === 'Business' ? 'Ask about trial' : 'Start free trial'} <span>↗</span></a><div class="plan-includes">${plan.name === 'Starter' ? 'WHAT’S INCLUDED' : `EVERYTHING IN ${plan.name === 'Business' ? 'STARTER' : 'BUSINESS'}, PLUS`}</div><ul class="check-list">${plan.features.slice(0, preview ? 5 : undefined).map(feature => `<li>${feature}</li>`).join('')}</ul></div></article>`).join('')}</div>${preview ? '<p class="pricing-disclaimer">Illustrative monthly pricing; minimum charges apply. Trial availability and final terms to be confirmed.</p>' : ''}`;
}
const homePricing = document.querySelector('#home-pricing');
const fullPricing = document.querySelector('#full-pricing');
if (homePricing) renderPricing(homePricing, true);
if (fullPricing) {
  renderPricing(fullPricing);
  document.querySelectorAll('[data-billing], [data-currency]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.billing) billing = button.dataset.billing;
    if (button.dataset.currency) currency = button.dataset.currency;
    document.querySelectorAll('[data-billing], [data-currency]').forEach(item => {
      const selected = item.dataset.billing ? item.dataset.billing === billing : item.dataset.currency === currency;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    renderPricing(fullPricing);
  }));
}

const personas = {
  owner: ['FOR BUSINESS OWNERS', 'A clearer view of your business, wherever you are.', "Know who's working, where they are and how your team is doing, without another phone call or spreadsheet."],
  hr: ['FOR HR MANAGERS', 'More time for people, less time on paperwork.', 'Keep leave balances, approvals and policies together so your people get the support they need.'],
  ops: ['FOR OPERATIONS', 'Keep your team moving, even when plans change.', 'See attendance across locations, manage shifts and spot gaps before they become bigger problems.'],
  finance: ['FOR FINANCE & PAYROLL', 'Start payroll with the details already in place.', 'Bring hours and attendance together in clear reports and export the data you need for payroll.']
};
document.querySelectorAll('[data-persona]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-persona]').forEach(tab => tab.setAttribute('aria-selected', String(tab === button)));
  const content = personas[button.dataset.persona];
  document.querySelector('#persona-kicker').textContent = content[0];
  document.querySelector('#persona-title').textContent = content[1];
  document.querySelector('#persona-copy').textContent = content[2];
}));
const tours = {
  checkin: ['A check-in you can count on.', "Staff check in with location and identity verification, whether they're on-site or out in the field."],
  schedule: ['A calmer way to manage the day.', 'Bring shifts, leave requests and approvals together in one clear view.'],
  report: ['From attendance to actionable insights.', 'See trends and prepare payroll-ready reports without reconciling paper registers.']
};
document.querySelectorAll('[data-tour]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-tour]').forEach(tab => tab.setAttribute('aria-selected', String(tab === button)));
  document.querySelector('#tour-title').textContent = tours[button.dataset.tour][0];
  document.querySelector('#tour-copy').textContent = tours[button.dataset.tour][1];
}));
document.querySelectorAll('[role="tablist"]').forEach(list => {
  const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
  tabs.forEach((tab, index) => {
    tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
    tab.addEventListener('click', () => tabs.forEach(item => { item.tabIndex = item === tab ? 0 : -1; }));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].click();
      tabs[next].focus();
    });
  });
});
const sandbox = document.querySelector('#sandbox-button');
if (sandbox) sandbox.addEventListener('click', () => { document.querySelector('#sandbox-message').textContent = 'The live sandbox is not connected yet. Ask about it during your demo.'; });

const staff = document.querySelector('#staff-count');
if (staff) {
  const wage = document.querySelector('#daily-wage');
  const lateness = document.querySelector('#lateness');
  const updateCalculator = () => {
    if (![staff, wage, lateness].every(input => input.checkValidity())) {
      document.querySelector('#savings').textContent = 'Check inputs';
      document.querySelector('#app-cost').textContent = '—';
      return;
    }
    const count = Number(staff.value);
    const value = count * Number(wage.value) * 22 * Number(lateness.value) / 100 * 0.5;
    document.querySelector('#savings').textContent = `GHS ${Math.round(value).toLocaleString('en')}`;
    document.querySelector('#app-cost').textContent = `GHS ${Math.max(399, count * 15).toLocaleString('en')}`;
  };
  [staff, wage, lateness].forEach(input => input.addEventListener('input', updateCalculator));
  updateCalculator();
}
const demoForm = document.querySelector('#demo-form');
if (demoForm) demoForm.addEventListener('submit', event => {
  event.preventDefault();
  document.querySelector('#form-message').textContent = 'Your request has not been sent: booking is not connected in this preview. Please return when scheduling is available.';
});

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('revealed'); observer.unobserve(entry.target); }
  }), { threshold: 0.08 });
  document.querySelectorAll('.problem-card, .pillar, .steps article, .quote-card').forEach(item => { item.classList.add('reveal'); observer.observe(item); });
}
