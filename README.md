# HAYYEZ | حيز

HAYYEZ is an Arabic-first room-planning demo. Explore a measured room, try furniture arrangements and compare saved layouts. The interface supports Arabic and English.

## Run locally

With Node.js 18 or newer, run `npm start` and open http://localhost:5173. Fonts, images and browser libraries are served locally. The checked-in runtime works without installing packages.

## Build

Edit the source styles in `css/` and run `node build.js` to refresh `css/bundle.css`. The landing page and public pages can be served by a static host at the domain root or in a subdirectory.

## Structure

- `index.html` contains the landing page.
- `pages/` contains the public pages, project dashboard, room setup and editor.
- `parts/` contains shared navigation, footer and brand book chapters.
- `js/` contains the interactive page, editor and project modules.
- `assets/` and `vendor/` contain the brand artwork, imagery, fonts and browser dependencies.

## Demo accounts and storage

Use a made-up email and a password created only for this demo. Accounts, projects and contact drafts live in browser storage for the current origin. Clearing site data removes them. Contact messages stay on the device. Uploaded or captured images serve as references for manual room measurements.
