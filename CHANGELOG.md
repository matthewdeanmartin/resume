# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
### Added
- Browser console v1 with `matt.help()`, plus a Markdown download alongside PDF and Word.
- A Customize list with a version of my résumé for each kind of job, or everything at once.

### Changed
- Grayscale layout, résumé simulator in the toolbar and individual Promote and Fire controls for each job.
- Months in my job dates, and Developer and DevOps as the name of the default résumé.

## [2.0.0] - 2026-12-21
### Added
- Booz Allen, my work on AWS deployments and my search for internal opportunities as of January 1, 2027.
- A time machine for my résumé, all the way back to Prince William County in 1998.
- Promotions, an exit interview, undo and a view of the keywords an ATS might see.
- Two future jobs, AI Assistant and Slop Code Repair Consultant.
- PDF, Word and contact downloads, a print view with my actual jobs, and links to my profiles.
- AI credits, a colophon, a changelog feed and machine-readable résumé data.

### Changed
- My Generic Techie résumé as the source for job titles, dates, bullets and projects.
- New typography, buttons, mobile layout and dark mode.
- Prerendered HTML at /resume/ and a redirect from /resume/browser/.
- Angular 22, Node 26 and npm 12, with tests before publication.
- Build maintenance since 1.0.0, including the [switch from Poetry to uv](https://github.com/matthewdeanmartin/resume/commit/19028b3) and [Python tooling updates](https://github.com/matthewdeanmartin/resume/commit/22a82fc).

### Security
- [Pinned workflow dependencies](https://github.com/matthewdeanmartin/resume/commit/d68b778), an Actions lockfile and automated checks.

## [1.0.0] - 2024-11-11
### Added
- The [first working Angular résumé](https://github.com/matthewdeanmartin/resume/commit/7709317), with buttons to hire me and fire me.
- LaTeX.css, GitHub Pages and a Python experiment with Word résumé fragments.

### Changed
- From my [unversioned social media résumé](https://github.com/matthewdeanmartin/resume/tree/7c4ffec) of December 15, 2020 to my professional résumé.

[Unreleased]: https://github.com/matthewdeanmartin/resume/commits/main/
[2.0.0]: https://github.com/matthewdeanmartin/resume/compare/7709317...main
[1.0.0]: https://github.com/matthewdeanmartin/resume/tree/7709317
