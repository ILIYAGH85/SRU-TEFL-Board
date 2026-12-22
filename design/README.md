# Component handoff

The existing Figma reference (Jmrb44YqVjWczseyV4PzAu, desktop 1:2 and mobile 1:536) was inspected for structure. No editable target was designated. These are local implementation captures, without Figma bindings or a pixel parity claim. Open gallery.html locally. Each column is an independent viewport. Fixtures are synthetic.

- Foundations in tokens.json mirror public/crystal.css. Inherit base values then apply dark, density and rail overrides. Surface and ink are for reading, glass and aura for orientation. Use local DM and platform Persian fallback. No web font request.
- Shell in public/views.js and main.js places search and status above content. Desktop groups collapse to a rail. Phone Schedule owns Timetable and Calendar. On Back preserve the hash destination. Check focus and scroll manually on complex routes.
- Home slots use a nonshrinking numeric leading track, wrapping title and trailing action. At 1363px the fixture's 13:30 grew from 24.77px and two lines to 55px and one line. The urgent link opens the source record. The next confirmed session gets the countdown.
- Coursework status buttons have fixed targets. In public/interaction.js one selected background follows the changed target, retaining velocity on reversal. Reduced motion skips the spring. Keep the selected state legible without animation.
- Schedule in public/week.js allocates a row per minute and columns per conflicting lane. Select a labelled day on phones. Agenda remains the dense alternative. Material details keep metadata readable without a fake download.
- Settings controls theme, density, opacity and motion. Use opaque mode when compositing is costly. Advanced lens refraction is absent.
- Local-only flows in test/browser.js cover saving personal progress, signing up, choosing Workspace migration and sync, and creating, editing, archiving and restoring as admin. Review queue and correction approval variants still need dedicated frame coverage.
