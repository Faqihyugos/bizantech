// Global site metadata

export const SITE_TITLE = "Faqih Yugo Susilo | DevSecOps Engineer";
export const SITE_DESCRIPTION =
  "Portfolio dan CV Faqih Yugo Susilo. DevSecOps Engineer dengan latar belakang 4 tahun sebagai Full-Stack Engineer, berfokus pada Application Security, CI/CD security pipeline (Jenkins, Aqua Trivy), GitOps (Kubernetes, ArgoCD), dan infrastruktur on-premises.";
export const TWITTER_HANDLE = "";
export const MY_NAME = "Faqih Yugo Susilo";
export const CV_URL = "/cv/CV-Faqih-Yugo-Susilo.pdf";

// setup in astro.config.mjs
const BASE_URL = new URL(import.meta.env.SITE);
export const SITE_URL = BASE_URL.origin;
