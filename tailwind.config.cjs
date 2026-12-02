/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.astro"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        body: ['"IBM Plex Sans"', "system-ui", "-apple-system", "sans-serif"],
        heading: ['"IBM Plex Sans"', "system-ui", "-apple-system", "sans-serif"],
        editorial: ['"Newsreader"', "Georgia", "serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        transparent: "transparent",
        current: "currentColor",
        paper: "#F4F1EA",
        "paper-tint": "#EAE5D9",
        "forest-ink": "#111915",
        "forest-panel": "#18231D",
        vermilion: {
          light: "#B83224",
          dark: "#F06449",
        },
        primary: {
          blue: "rgb(var(--color-accent) / <alpha-value>)",
          green: "rgb(var(--color-accent) / <alpha-value>)",
          yellow: "rgb(var(--color-accent) / <alpha-value>)",
        },
        accent: "rgb(var(--color-accent) / <alpha-value>)",
        surface: "rgb(var(--color-bg-surface) / <alpha-value>)",
        rule: "rgb(var(--color-border-rule) / <alpha-value>)",
        text: {
          body: "rgb(var(--color-text-body) / <alpha-value>)",
          bold: "rgb(var(--color-text-bold) / <alpha-value>)",
          heading: "rgb(var(--color-text-heading) / <alpha-value>)",
          muted: "rgb(var(--color-text-muted) / <alpha-value>)",
          code: "rgb(var(--color-text-code) / <alpha-value>)",
          link: "rgb(var(--color-text-link) / <alpha-value>)",
          selection: "rgb(var(--color-text-selection) / <alpha-value>)",
        },
        bg: {
          body: "rgb(var(--color-bg-body) / <alpha-value>)",
          code: "rgb(var(--color-bg-code) / <alpha-value>)",
          selection: "rgb(var(--color-bg-selection) / <alpha-value>)",
        },
        border: {
          code: "rgb(var(--color-border-code) / <alpha-value>)",
        },
      },
      typography: () => ({
        DEFAULT: {
          css: {
            maxWidth: "70ch",
            fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
            a: {
              color: "rgb(var(--color-text-link))",
              textDecoration: "underline",
              textDecorationThickness: "1.5px",
              textUnderlineOffset: "3px",
              fontWeight: "500",
              "&:hover": {
                color: "rgb(var(--color-text-heading))",
              },
            },
            "h1, h2, h3, h4, h5": {
              color: "rgb(var(--color-text-heading))",
              fontWeight: "700",
              letterSpacing: "-0.02em",
            },
            h2: {
              marginTop: "2.25rem",
              marginBottom: "0.875rem",
            },
            "code::before": {
              content: "none",
            },
            "code::after": {
              content: "none",
            },
            code: {
              fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
              fontWeight: "500",
              fontSize: "0.875em",
            },
            blockquote: {
              borderLeftWidth: "2px",
              borderLeftColor: "rgb(var(--color-accent))",
              backgroundColor: "rgb(var(--color-bg-surface))",
              color: "rgb(var(--color-text-heading))",
              fontFamily: '"Newsreader", Georgia, serif',
              fontStyle: "italic",
              fontWeight: "400",
              fontSize: "1.125em",
              padding: "1rem 1.25rem",
              margin: "1.75rem 0",
            },
            "blockquote p:first-of-type::before": {
              content: "none",
            },
            "blockquote p:last-of-type::after": {
              content: "none",
            },
            hr: {
              borderColor: "rgb(var(--color-border-rule))",
            },
            img: {
              border: "1px solid rgb(var(--color-border-rule))",
            },
            table: {
              fontSize: "0.9375rem",
              borderCollapse: "collapse",
            },
            thead: {
              borderBottomWidth: "1.5px",
              borderBottomColor: "rgb(var(--color-text-heading))",
            },
            "tbody tr": {
              borderBottomColor: "rgb(var(--color-border-rule))",
            },
          },
        },
        editorial: {
          css: {
            "--tw-prose-body": "rgb(var(--color-text-body))",
            "--tw-prose-headings": "rgb(var(--color-text-heading))",
            "--tw-prose-lead": "rgb(var(--color-text-muted))",
            "--tw-prose-links": "rgb(var(--color-text-link))",
            "--tw-prose-bold": "rgb(var(--color-text-bold))",
            "--tw-prose-counters": "rgb(var(--color-accent))",
            "--tw-prose-bullets": "rgb(var(--color-accent))",
            "--tw-prose-hr": "rgb(var(--color-border-rule))",
            "--tw-prose-quotes": "rgb(var(--color-text-heading))",
            "--tw-prose-quote-borders": "rgb(var(--color-accent))",
            "--tw-prose-captions": "rgb(var(--color-text-muted))",
            "--tw-prose-code": "rgb(var(--color-text-code))",
            "--tw-prose-pre-code": "#F4F1EA",
            "--tw-prose-pre-bg": "#18231D",
            "--tw-prose-th-borders": "rgb(var(--color-border-rule))",
            "--tw-prose-td-borders": "rgb(var(--color-border-rule))",
          },
        },
      }),
    },
  },
  plugins: [require("@tailwindcss/typography")],
};
