/** Contact details and links used on every page. */
export interface ContactLink {
  label: string;
  text: string;
  href: string;
}

export const email: ContactLink = {
  label: 'Email',
  text: 'dhruvvgandhi3110@gmail.com',
  href: 'mailto:dhruvvgandhi3110@gmail.com',
};

export const linkedin: ContactLink = {
  label: 'LinkedIn',
  text: 'LinkedIn',
  href: 'https://www.linkedin.com/in/dhruv-gandhi-02426b226/',
};

export const github: ContactLink = {
  label: 'GitHub',
  text: 'github.com/DhruvGandhi31',
  href: 'https://github.com/DhruvGandhi31',
};

// To update the résumé, replace the PDF and keep its name. The link only shows if the
// file is there, which astro.config.mjs checks.
export const resume: ContactLink | undefined = import.meta.env.HAS_RESUME
  ? { label: 'Résumé', text: 'Download my résumé (PDF)', href: '/Dhruv_Gandhi_resume.pdf' }
  : undefined;

export const tabs = [
  { label: 'Home', href: '/' },
  { label: 'Timeline', href: '/timeline/' },
  { label: 'Projects', href: '/projects/' },
  { label: 'References', href: '/references/' },
];
