# Work value estimator

A small offline calculator that turns your own logged work totals into a rough dollar value
of the revenue that work touched.

- **Everything stays in your browser.** Your numbers and rates are saved only in this
  device's local storage — nothing is uploaded, and there is no backend or account.
- **How to use it:** enter your all-time work totals, set each service rate to match your
  workplace, and read the estimate. "Copy summary" puts a plain-text version on your
  clipboard.
- **Three tiers:** one headline service billed 1:1, shared services shown in dollars but
  flagged "not yours alone," and internal tasks shown as plain counts.

Static HTML/CSS/JS, no dependencies. Serve the folder with any static web server (ES modules
need `http(s)://`, not `file://`), or visit the published page.
