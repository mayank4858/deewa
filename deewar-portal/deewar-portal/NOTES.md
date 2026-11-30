# Deewar Portal: setup, logins and dealer catalogue guide

## What is in this folder (6 files)
portal/index.html     Sign-in page (portal main page) with Admin and Dealer tabs
portal/admin.html     Admin dashboard: Overview, Enquiries, Catalogues, Dealers
portal/dealer.html    Dealer dashboard: Overview, My enquiries, Catalogue guide
portal/portal.css     Shared styles (no external fonts or libraries)
portal/portal.js      Shared logic for all three pages
NOTES.md              This file

## 1. Install into your site
1. Copy the `portal` folder into your `deewar-site` folder, next to `index.html`.
2. Open `server/server.js`. Just above the line `/* static */`, paste:

   /* portal: login, admin and dealer dashboards */
   app.get("/portal", (req, res) => res.redirect("/portal/index.html"));
   app.use("/portal", express.static(path.join(ROOT, "portal"), { maxAge: "1h", index: false, dotfiles: "deny" }));

3. Start the site (double-click START-WINDOWS.bat, or run `npm start`).
4. Open http://localhost:3000/portal in your browser.

IMPORTANT: always open the site through http://localhost:3000. If you double-click
index.html, the browser loads it from the disk with no CSS or JavaScript, so the page
looks plain and the menu stays empty. That is why the screenshot looked unstyled.

The main website is `index.html` in the site folder, served at http://localhost:3000.
The old admin panel still works at /admin.

## 2. Logins

ADMIN
- Username: none. Admin uses the password only.
- Password: the value of `ADMIN_PASSWORD` you set when starting the server
  (or typed into START-WINDOWS.bat). Minimum 8 characters.
- To change it: change `ADMIN_PASSWORD` in your environment or host settings, then restart.
  It cannot be changed from the dashboard in this version.

DEALER
- Created by the admin in the Dealers page: name, phone, state, city, username, password.
- Username: lowercase letters, numbers, dot, dash or underscore, 3 to 40 characters.
- Password: 6 or more characters. Give both to the dealer privately.
- To reset: admin opens Dealers, clicks "Set login", and enters a new username and password.
- Dealers sign in on the Dealer tab of /portal and only see their own enquiries.

TEST BEFORE GOING LIVE
Create a test dealer (for example username `testdealer`, password `test1234`).
Delete it from the Dealers page before the site goes live.

## 3. How a dealer gets catalogues and designs uploaded

Current version: dealers view their enquiries and the catalogue guide, but they do not
upload files themselves. Catalogue uploads are done by the admin. The workflow is:

1. The dealer saves the design photos, naming each file with its design code (for example 101.jpg).
2. The dealer sends the photos to the Deewar team and names the catalogue.
3. The admin opens /portal, goes to Catalogues, and does one of these:
   - Click "New catalogue", enter a name and family, and create it.
   - On the catalogue row, use "Add designs" to choose up to 40 images at a time.
4. The new designs appear on the public website.

Customer enquiries are linked to a dealer when the customer chooses that dealer on the site.
The admin sees all enquiries. Each dealer sees only their own.

If you want dealers to upload directly, that needs an approval step so no unreviewed
images go live. It can be added as a "pending review" queue.

## 4. Admin day-to-day
- Enquiries: change status (New, Called, Quoted, Closed), add a note, call or WhatsApp
  the customer, delete spam, or download all enquiries as CSV (opens in Excel).
- Catalogues: create, add designs, or delete a catalogue. Deleting removes its designs.
- Dealers: add, set login, or remove.

## 5. Known limits in this version
- The admin password is set by environment variable, not from the dashboard.
- Dealers cannot upload. The admin does uploads (see section 3).
- "Set login" uses simple browser prompts to keep the code short.
- The public site still uses its 575 catalogue photos from the zip. Removing them would
  break the designs on the website, so they were left in place. The new portal adds only the 6 files above.
- Built-in catalogues (in server/builtin.json) are managed by the site files, not the dashboard.
  Catalogues created from the dashboard can be edited there.
- The create-dealer API response includes the stored password hash. It is only returned to the
  logged-in admin, but you can remove it by changing the response to return only id, n, ph, s, ci, u.
