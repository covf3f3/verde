# A teacher's class book

One Google Sheet that shows a whole class's Verde numbers, so nobody has to open each student's game.

**Don't turn this on for students until the district says yes.** It puts student data, tied to school email addresses, in a teacher's Google Drive. That's different from the saves cleared on 12/18/2026, which only the student can open.

## What goes where

- A student's game sends one line of numbers: problems and first tries for each skill, the step they're on, mistakes that came up twice or more, and the counts on the teacher view's Log tab.
- It never sends the ruler's name, the realm's name or anything else the student typed. Google adds the student's school email, which is how the teacher knows whose numbers they are.
- It goes from the student's own sign-in to the teacher's own Google Drive. It never goes through GitHub, Claude or the Verde launcher.
- Only the teacher can open the Sheet, until they share it. To let a co-teacher see it, share the Sheet with them.

## Set up a class (about 5 minutes)

1. Make a new Google Sheet in your school account. Name it something like "Verde class book".
2. Choose **Extensions → Apps Script**. Delete what's there, paste all of `ClassBook.gs`, and save.
3. Reload the Sheet. A **🌱 Verde** menu appears.
4. Choose **🌱 Verde → Set up my class**. Google asks you to allow it, because it makes a Form and fills in this Sheet. Then type the class's name, the way students should see it.
5. It shows your class code, like TULIP27, and two lines to send to whoever runs the Verde launcher.
6. Open the new Form from your Drive and press **Publish** (or **Published**) at the top. Check that people in the school district can respond, and nobody else.

To give another teacher their own, share an empty copy with **File → Make a copy** before any numbers come in. Each teacher does steps 4 to 6 in their own copy.

## Turn class codes on (the owner of the Verde launcher)

Do this once, in the Verde Apps Script project.

1. Paste the new `launcher/apps-script/Code.gs` over the old one. Then choose **Deploy → Manage deployments → Edit → New version**. Never make a new deployment.
2. In **Project Settings → Script properties**, add the teacher's two lines: the first is the property, like `class-TULIP27`, and the second is its value.
3. Add one more property: `classes`, with the value `send`. This is the switch. Until it's there, no student sees anything about classes.

Students then open 🌱 Look What I Can Do, choose **📨 My class**, and type the code once. After that, **📨 Send my numbers** opens the Form with their numbers in it, and they press Submit.

To turn it all off again, change `classes` to `off`.

## Automatic sending (built, and off)

It needs the district's okay for numbers to come in without a student pressing anything. Then:

1. In the class book's Apps Script, choose **Deploy → New deployment → Web app**. Set **Execute as** to Me and **Who has access** to your school district.
2. In the Sheet, choose **🌱 Verde → Automatic sending…** and paste the web app's address.
3. The class code's second line has changed. The launcher's owner replaces it in Script properties and changes `classes` to `auto`.

Students who already joined don't do anything. Their numbers go at the end of a game day, at most every 15 minutes, and each day's numbers replace that day's earlier ones.

**Try it on one student Chromebook first.** Two things can only be checked there: whether Google tells the class book which student is signed in (staff and student accounts have to count as one school), and whether the hidden page is allowed to load. If either fails, nothing is sent or lost, and the button still works.

## The pages

- **Class:** one row for each student. The ones to look at first are on top, with the reason in words. The cutoffs are at the top of the script (`VERDE_LOOK`), and they're Claude's, not anyone's rule.
- **Mistakes:** students who share a mistake, ready to be small groups. An answer that fits an idea doesn't prove what a student was thinking.
- **Log:** each student's last numbers of each week, in the January data log's order.
- **Students:** type a name or a code beside each email, and a group.

The pages fill in when the Sheet opens. **Refresh the pages** does it any time.

## At the end of the year

**🌱 Verde → Erase all the numbers…** clears the Sheet and the Form. Google may keep deleted versions in **File → Version history**, so delete the whole Sheet and the Form to be sure.

## For whoever changes the code

`server.js` is the source. `npx tsx tools/launcher/build_class_book.ts` builds `ClassBook.gs`, which adds the game's names for skills and mistakes. `tests/class.test.ts` runs the built file against a stand-in for Google.
