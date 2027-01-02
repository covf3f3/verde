# A teacher's class book

One Google Sheet that shows a whole class's Verde numbers, so nobody has to open each student's game. **🌱 Verde → Open the dashboard** shows all of it: the class at a glance, trends, who's on which step, where the current pace leads, shared mistakes, and one student at a time.

**Don't turn this on for students until the district says yes.** It puts student data, tied to school email addresses, in a teacher's Google Drive. That's different from the saves cleared on 12/18/2026, which only the student can open.

## What goes where

- A student's game sends one line of numbers: problems and first tries for each skill, the steps they've passed and the day they passed each one, mistakes that came up twice or more, the counts on the teacher view's Log tab, and how many problems and minutes a typical sitting has.
- Since M4d it also sends how the student chooses operations: how many story plans were right, and for each kind of story, how often they picked + − × ÷ first.
- Since M5 it also sends how many math facts come back right away, how many of those divided too, and how many hidden answers were right and missed on the drums (battles and the practice arena). It sends nothing about the rhythm.
- Since M5a it also sends where each fact from 0 × 0 to 10 × 10 is (not played yet, whole fact showing, product hidden, comes back right away, divided too), with how many times the hidden answer was right and missed. The dashboard's **Math facts** page is made from it.
- Since M5h it also sends where the time went, in whole minutes over the last two weeks: on the practice arena's drums (drum jams and practice battles), on the realm's own drums (battles and songs), and on everything else. It counts sittings of 10 minutes or more, and it never says which day or what time a student played.
- It never sends the ruler's name, the realm's name or anything else the student typed. Google adds the student's school email, which is how the teacher knows whose numbers they are.
- It goes from the student's own sign-in to the teacher's own Google Drive. It never goes through GitHub, Claude or the Verde launcher.
- **By themselves (automatic sending), the numbers go in the body of a POST,** from a page nobody sees to the teacher's class book. They're never in a web address, so they aren't left in browser history or in lists of addresses. The class book reads nothing from its address, and it answers with one word: whether the line was taken.
- **With the 📨 button, the numbers are in the address of the Google Form's page.** That address stays in the student's own browser history on that account, and Google sees it. It has no name or email in it. See "Why the Form's page still has them in its address" below.
- Only the teacher can open the Sheet, until they share it. To let a co-teacher see it, share the Sheet with them as an **Editor**: Google shows the 🌱 Verde menu only to people who can edit.
- The dashboard is a window over the Sheet, made by the Sheet's own script. It has students' names or codes in it, not their email addresses. It loads nothing from outside but its font, from Google.

## Set up a class (about 5 minutes)

1. Make a new Google Sheet in your school account. Name it something like "Verde class book".
2. Choose **Extensions → Apps Script**. Delete what's there, paste all of `ClassBook.gs`, and save.
3. Reload the Sheet. A **🌱 Verde** menu appears.
4. Choose **🌱 Verde → Set up my class**. Google asks you to allow it, because it makes a Form and fills in this Sheet. Then type the class's name, the way students should see it.
5. It shows your class code, like TULIP27, and two lines to send to whoever runs the Verde launcher.
6. Open the new Form from your Drive and press **Publish** (or **Published**) at the top. Check that people in the school district can respond, and nobody else.

7. In the **Students** page, type a name or a code beside each email address, and a group (like "Resource 1:30"). The dashboard can show one group at a time.

Two teachers who share their students need only one class book: share it. To give another teacher their own, share an empty copy with **File → Make a copy** before any numbers come in. Each teacher does steps 4 to 6 in their own copy.

## The link for Google Classroom

Students don't have to type a code. Choose **🌱 Verde → Make the Classroom link…** and paste the address students use to play Verde. It gives back the same address with the class on the end (`…/exec?class=TULIP27`). Post that in Google Classroom as a **Material**. A student clicks it, Verde asks "Is this your class?", and they tap **Yes, join my class** once.

Verde never reads Google Classroom itself. That would put a permission screen in front of every student, and the district might have to approve it.

## Try it before any student sees it

1. **🌱 Verde → See a made-up class** opens the dashboard with nobody real in it. It works as soon as the script is pasted.
2. Do the setup above, then "Turn class codes on" below with `classes` set to `link`. Now only someone who opens the class's own link sees anything about classes, and nobody has the link but you.
3. Open the link in your own account, join, play a few problems, press **📨 Send my numbers** and Submit. Your own numbers should show up in the dashboard.

## Turn class codes on (the owner of the Verde launcher)

Do this once, in the Verde Apps Script project.

1. Paste the new `launcher/apps-script/Code.gs` over the old one. Then choose **Deploy → Manage deployments → Edit → New version**. Never make a new deployment.
2. In **Project Settings → Script properties**, add the teacher's two lines: the first is the property, like `class-TULIP27`, and the second is its value.
3. Add one more property: `classes`. This is the switch. Until it's there, no student sees anything about classes.
   - `link`: only students who open a class's own link. Everyone else sees nothing. **Start with this one.**
   - `send`: every student also has a place to type a code (🌱 Look What I Can Do → **📨 My class**).

Once a student has joined, **🌱 Look What I Can Do → 📨 My class → 📨 Send my numbers** opens the Form with their numbers in it, and they press Submit.

To turn it all off again, change `classes` to `off`.

## Automatic sending

Numbers go to the Sheet while students play, with no button and no Submit. It's off until you turn it on, and it needs the district's okay first, because a student isn't pressing anything.

1. In the class book's Apps Script, choose **Deploy → New deployment → Web app**. Set **Execute as** to Me and **Who has access** to your school district (not "Anyone"). Copy the address it gives you.
2. In the Sheet, choose **🌱 Verde → Automatic sending…** and paste that address.
3. It shows your class's two lines again. The second one is new. The launcher's owner puts it in place of the old one, in Script properties. `classes` stays as it is.

Students who already joined don't do anything. Their numbers go when they open a realm, after a problem, after a round in the practice arena, and at the end of a game day, at most every 15 minutes. Each day's numbers replace that day's earlier ones.

**Check it on one student Chromebook first.** Open the web app's address (the one from step 1) in a new tab. It says whether automatic sending is on, whether it can reach the Sheet, and whether Google tells the class book who is signed in: three ✅ lines. Then press **Send a test**. A new tab with a fourth ✅ means a POST from this account gets through; nothing is saved. Staff and student accounts have to count as one school for that. Then open the class's link, join, solve a problem, and look for the row on the Sheet's **Automatic** page. That second part shows whether the hidden page loads inside the game.

If the numbers don't get through 3 times in a row, the student's **📨 My class** screen goes back to the button. Nothing is lost, and Verde keeps trying.

**If your class book is from before version M5, do this now:** the older one can't take a POST, so nothing would get through from an M5 game.

**If it's from before version M5h,** everything still gets through. It just doesn't show drum time until you paste the new one. Then the numbers students already sent show it, too, back to the day their game became M5h.

**When `ClassBook.gs` changes,** paste the new one, reload the Sheet, and choose **Deploy → Manage deployments → Edit → New version**. A *new deployment* would have a new address, and Verde would keep sending to the old one.

To stop it, choose **🌱 Verde → Automatic sending…** again. That works right away, for everyone.

## Why the Form's page still has them in its address

Automatic sending moved to a POST in M5 (12/31/2026). The 📨 button didn't, because Google Forms has one documented way to open a form with answers already in it: a pre-filled link, which is an address with the answers on the end. Posting to a Form's own address would *submit* it, and the student has to see the numbers and press Submit. So that page is unchanged.

**If that matters to your district,** there is a way that uses only Google and keeps the Submit button. Verde would POST the numbers to the class book in a new tab. That page would show the student the numbers in plain words, with its own Submit button, and nothing would be written until it's pressed. It isn't built. It would need the web app from "Automatic sending," step 1, even for a class that only uses the button.

A POST keeps the numbers out of addresses. It doesn't change who gets them: they still go through Google to the teacher's Sheet, with the student's school email, and the district's okay is still needed.

## The dashboard

- **At a glance:** four totals, up to six things that stand out, and every student against every standard: steps passed, first tries, or problems done.
- **Trends:** the group week by week, and a small chart for each student beside the group's average.
- **Standards:** who is on which step, with each step's "I can" line, for making small groups.
- **Looking ahead:** where each student's pace leads by a day you pick, and who is likely to reach a goal you set. It plays Verde's own rules forward 300 times with that student's last two weeks. It counts steps in Verde, not test scores, and it was checked on made-up students only (`tools/launcher/outlook_check.ts`).
- **Math facts:** every fact from 0 × 0 to 10 × 10 with the tricky ones starred, for everyone, a group or one student. **Where the time goes** is at the bottom: one bar a student, with the arena's drums, the realm's drums, and everything else.
- **Mistakes:** the ones students share, and whether missed story problems are about the operation or the working out.
- **Goals:** whether Verde itself is working. Five goals, set on Dec 29, 2026, before any student played, and what would make us look closer. They count students, not averages, and say "too early" until there's enough to go on. They're in `src/game/goals.ts`, and they don't change without Sean's say-so.
- **One student:** all of it, for one.

Pick a group, or a unit, or one or more standards, and every page follows. **Hide names** swaps names for numbers, for a projector or a photo.

### When a student is mostly drumming

**At a glance** says so first, like this: "Nettle spent more than half of Verde on the practice arena's drums in the last two weeks. 136 of 220 minutes." It takes more than half of the minutes, over 3 or more sittings of 10 minutes or more. The Sheet's **Class** page puts that student near the top with the same reason.

- **Why it matters:** math facts don't count as problems, and no unit math comes up in a drum jam or a practice battle. The other numbers only make that student look quiet.
- **What it doesn't mean:** that the time was wasted, or that a student did something wrong. Facts are worth practicing, and you may have asked for it.
- **What it leaves out:** drums during real battles (they come with the realm's math), the arena's potion room, stall and number line (they're story practice), and sittings under 10 minutes.
- **Without class codes,** the same line shows in the game: 🌱 Look What I Can Do → 🔑 Teacher, on every tab but the Log, which has the minutes themselves.

The cutoffs are Claude's, offered on 1/1/2027: `DRUM_LOOK` in `src/game/drumtime.ts`, and `sittings` in the script's `VERDE_LOOK`. A test checks that the two agree.

## The pages

- **Class:** one row for each student. The ones to look at first are on top, with the reason in words. The cutoffs are at the top of the script (`VERDE_LOOK`), and they're Claude's, not anyone's rule.
- **Mistakes:** students who share a mistake, ready to be small groups. An answer that fits an idea doesn't prove what a student was thinking.
- **Log:** each student's last numbers of each week, in the January data log's order.
- **Students:** type a name or a code beside each email, and a group.

The pages fill in when the Sheet opens. **Refresh the pages** does it any time.

## At the end of the year

**🌱 Verde → Erase all the numbers…** clears the Sheet and the Form. Google may keep deleted versions in **File → Version history**, so delete the whole Sheet and the Form to be sure.

## For whoever changes the code

`server.js` is the Sheet's side and `dash/` is the dashboard (`model.ts` counts, `outlook.ts` looks ahead, `notice.ts` says what stands out, `view.ts` draws). `npx tsx tools/launcher/build_class_book.ts` builds both into `ClassBook.gs`, with the game's names and a made-up class (`tools/launcher/demo_class.ts`). `tests/class.test.ts` and `tests/dash.test.ts` run the built file against a stand-in for Google (`tools/launcher/fake_google.ts`), and the game's end-to-end test plays the sending. Neither can prove what real Google accounts do: only the check on a student Chromebook can. `npx tsx tools/launcher/see_dash.ts <folder> [width] [light|dark]` pictures every page.
