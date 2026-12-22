# Matthew Martin’s interactive résumé

[Read my résumé](https://matthewdeanmartin.github.io/resume/)

I had an idea. What if you could hire me or fire me right from my résumé? Now you can promote me, too.

As of January 1, 2027, I’m only open to Internal Opportunities at Booz Allen.

## What you can do

- Click **Customize** to pick the version for a DevOps, Python, data or other role, or show everything I’ve done.
- Move the slider back to 1998 and see what I was doing with SQL Server.
- Click **How ATS sees my résumé** to black out everything except the keywords.
- Hire me, promote me or give me an exit interview. Each year has its own history. You can undo a decision or reset everything.
- Click **Show future jobs**. If you need me back, click **Rehire Matt**.
- Print my résumé or download the PDF or Word document. Those always show my actual jobs.

The personnel decisions stay in your browser until you reload the page. Sharing sends a link to my real résumé, in the version you picked.

[Changelog](CHANGELOG.md) · [AI credits](data/credits.toml) · [Colophon](https://matthewdeanmartin.github.io/resume/colophon/) · [Contributing](CONTRIBUTING.md)

## How I made this

I wrote the first version with help from a chatbot in 2024. I had to fix the Angular code and get the thing to compile. In 2026 I got a chatbot to work on the code the first chatbot wrote.

The [Angular app](hire-matt/README.md) starts with my Developer and DevOps résumé and can show my other versions. GitHub Actions builds the site, tests it and publishes the prerendered files to GitHub Pages. The old link at `/resume/browser/` redirects to `/resume/`.

The Python fragment merger in `generate.py` is a separate experiment.
