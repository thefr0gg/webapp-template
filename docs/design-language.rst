Design language
===============

The UI is deliberately small: one accent colour, one typeface, a handful of
components. Consistency comes from reusing those pieces, not from decorating.
The tokens live in ``frontend/app/app.css`` (``@theme``), the components in
``frontend/app/components/common.tsx``, and the rules below are enforced by
ESLint (see :ref:`design-enforcement`).

Principles
----------

Calm
   Plenty of white space, one accent colour, no gradients except the single
   brand panel on the auth pages. Colour carries meaning; it is not decoration.

Clear
   One primary action per view. Labels say what will happen. Errors say what
   went wrong and, where possible, how to fix it.

Accessible by default
   WCAG 2.1 AA is the floor: contrast, visible keyboard focus, real
   ``<button>``/``<a>`` elements, labelled inputs, announced status messages.

Consistent
   If a component exists, use it. If it doesn't and you need it twice, add it
   to ``common.tsx`` rather than styling it inline.

Colour
------

.. list-table::
   :header-rows: 1
   :widths: 22 30 48

   * - Role
     - Token
     - Use
   * - Brand / action
     - ``primary-600`` (hover ``700``)
     - Primary buttons, links, active nav item, focus ring (``500``), icons.
       ``primary-50`` for tinted tiles.
   * - Text
     - ``gray-900`` / ``gray-700`` / ``gray-600`` / ``gray-500``
     - Headings / body and labels / secondary copy / captions and hints.
       **Never lighter than** ``gray-500`` **for text.**
   * - Surfaces
     - ``white``, ``gray-50``, ``gray-100``
     - Page and cards / subtle fills / secondary buttons and footer.
   * - Borders
     - ``gray-200`` (containers), ``gray-300`` (inputs)
     - Hairlines only; never thicker than 1px except the focus ring.
   * - Success
     - ``green-50`` / ``200`` / ``800``
     - Confirmations (saved, created).
   * - Error
     - ``red-50`` / ``200`` / ``800``, ``red-600`` solid
     - Failures and destructive actions.
   * - Warning
     - ``yellow-50`` / ``200`` / ``800``
     - Things the user should double-check.
   * - Info
     - ``blue-50`` / ``200`` / ``800``
     - Neutral notices.

Rules:

* Only ``primary``, ``gray``, ``red``, ``green``, ``yellow``, ``blue``, ``white``
  and ``black`` are allowed. Add a new hue to ``@theme`` *and* to this page first.
* Never use a colour as the only signal: pair it with an icon or text
  (alerts do both).
* No hex values or arbitrary colour utilities (``bg-[#123456]``). Use tokens.
* No inline ``style`` attributes.

Typography
----------

Typeface: **Inter** (``font-sans``), falling back to the system UI font.

.. list-table::
   :header-rows: 1
   :widths: 20 20 60

   * - Role
     - Classes
     - Use
   * - Display
     - ``text-5xl md:text-7xl font-extrabold tracking-tight``
     - Landing hero only. One per page.
   * - Page title
     - ``text-3xl font-bold``
     - ``<h1>`` of app pages.
   * - Section title
     - ``text-2xl font-bold`` / ``text-lg font-semibold``
     - Auth page titles / card headings.
   * - Lead
     - ``text-xl`` / ``text-lg`` in ``gray-600``
     - Intro paragraph under a title.
   * - Body
     - ``text-base`` in ``gray-700``/``gray-900``
     - Default.
   * - UI label
     - ``text-sm font-medium``
     - Field labels, nav links, small buttons.
   * - Caption
     - ``text-xs`` in ``gray-500``
     - Hints and metadata.

Rules: one ``<h1>`` per page, headings in order (no skipping levels),
sentence case everywhere, line length of copy capped (``max-w-2xl``).

Spacing and layout
------------------

* 4px grid: use Tailwind's spacing scale; prefer ``1 2 3 4 6 8 12 16``.
* Page container: ``max-w-7xl mx-auto px-4 sm:px-6 lg:px-8``.
* Page sections are separated by ``py-12``; related items by ``gap-3``/``gap-4``;
  cards in a grid by ``gap-6``.
* Forms are a vertical stack with ``space-y-4``; a form never exceeds
  ``max-w-md``.
* Mobile first. Everything must work at 360px wide; multi-column grids collapse
  to one column below ``md``.

Shape and elevation
-------------------

.. list-table::
   :header-rows: 1
   :widths: 25 25 50

   * - Element
     - Radius
     - Elevation
   * - Button, input, alert
     - ``rounded-lg``
     - none
   * - Card, icon tile
     - ``rounded-xl``
     - ``border border-gray-200 shadow-sm``
   * - Header
     - none
     - ``shadow-sm``
   * - Overlays: dialogs, menus, toasts
     - ``rounded-xl``
     - ``shadow-xl`` (``border border-gray-200``)

Icons
-----

* **Lucide only** (``lucide-react``). Do not mix in other icon sets or emoji.
* Sizes: ``h-4 w-4`` beside small text, ``h-5 w-5`` in alerts and large buttons,
  ``h-7 w-7`` in feature tiles.
* Decorative icons get ``aria-hidden="true"``. An icon-only control needs an
  ``aria-label``.
* Icons inherit ``currentColor``; never colour them independently of their label.

Components
----------

Use the shared components in ``~/components/common``:

``Button``
   ``primary`` (one per view), ``secondary``, ``danger`` (destructive only).
   Sizes ``sm``/``md``/``lg``. Pass ``isLoading`` for async actions; it disables
   the button and shows a spinner.

``ButtonLink``
   A router link that *looks* like a button. Navigation is a link, an action is
   a button. Never nest one inside the other.

``Input``
   Always has a visible ``label``. Validation errors go in ``error`` (shown
   under the field), not in a toast.

``Alert``
   ``success``, ``error``, ``warning``, ``info``. Errors use ``role="alert"``,
   the rest ``role="status"``.

``Card``, ``Loader``
   Containers and loading indicators.

Rules: do not hand-style a ``<button>`` (use ``Button``); do not build a second
"card" or "alert". Extend the component instead.

Overlays and complex widgets (shadcn/ui)
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

Anything with hard accessibility behaviour (dialogs, menus, selects, tooltips,
tabs, toasts) comes from `shadcn/ui <https://ui.shadcn.com>`_ rather than being
hand-rolled. These live in ``frontend/app/components/ui/`` and are built on the
``radix-ui`` primitives, which supply focus trapping, focus return, Escape to
close, scroll locking and ARIA.

* **Adopt only when needed.** The basics stay in ``common.tsx``; add a shadcn
  component when you first need one, not the whole set up front.
* **One palette.** shadcn components are restyled to this page's tokens
  (``bg-white``, ``text-gray-600``, ``primary-*``), not shadcn's CSS-variable
  theme. ``components.json`` has ``cssVariables: false`` so ``npx shadcn add``
  generates the same thing.
* **Use our primitives inside them.** Buttons in a dialog are our ``Button``,
  not a raw ``<button>``. Raw elements are only allowed in ``common.tsx`` and
  ``components/ui/``.
* **Review what the CLI generates.** Replace colours outside the palette and
  anything that breaks the rules on this page; ``npm run lint`` will tell you.

Dialogs
   ``Dialog`` for anything modal; ``ConfirmDialog`` for "are you sure?". Always
   a ``DialogTitle`` (it labels the dialog) and, when useful, a
   ``DialogDescription``. Surface ``rounded-xl border border-gray-200 bg-white
   shadow-xl`` on a ``bg-gray-900/50`` overlay, ``max-w-md``. Footer: secondary
   "Cancel" then the primary action, right-aligned (stacked on mobile). The
   confirm button names the action ("Change email", not "OK"); use ``danger``
   only for destructive actions. Closes with Escape, the X, Cancel or an overlay
   click, and focus returns to what opened it. Use a dialog to confirm
   consequential changes (such as the address you sign in with), not for routine
   messages.

Dropdown menus
   ``DropdownMenu`` for a short list of actions behind one trigger (the account
   menu in the header). Items are verbs or destinations; navigation items are
   real links (``<DropdownMenuItem asChild><Link .../></DropdownMenuItem>``).
   The trigger needs an accessible name (``aria-label``) if it shows only an
   icon. Radix gives arrow-key navigation, type-ahead, Escape and focus return.
   Don't hide the only route to a primary action inside a menu, and don't nest
   menus.

Toasts
   ``toast.success("Profile updated.")`` from ``~/components/ui/sonner`` for a
   transient confirmation of something the user just did. One short sentence,
   past tense, no exclamation mark. Toasts disappear on their own and are
   announced politely to screen readers, so never put anything in one that the
   user must act on. **Errors and anything needing action stay inline in an**
   ``Alert`` next to the thing that failed.

Choosing the right message
   * Result of the action the user just took, nothing to do: toast.
   * Something went wrong, or the user must do something: inline ``Alert``.
   * Needs a decision before it happens: ``ConfirmDialog``.

States and motion
-----------------

* Every interactive element has hover, ``focus-visible``, disabled and (if
  async) loading states. Focus uses the ``focus-ring`` utility
  (``ring-2 ring-primary-500 ring-offset-2``); never remove an outline without
  replacing it.
* Hover transitions: ``transition-colors duration-200``. Nothing else animates
  except the spinner.
* Motion respects ``prefers-reduced-motion`` (handled globally in ``app.css``).
* Minimum target size 32px high (``sm`` buttons), 40px for primary actions.

Content and voice
-----------------

* Sentence case: "Create account", not "Create Account".
* Fixed auth vocabulary: **Sign in**, **Sign out**, **Create account**. Not
  "Login", "Logout" or "Register".
* Buttons start with a verb ("Save", "Create account"). Avoid "Submit" and "OK".
* Be direct and plain; no exclamation marks, no jargon.
* Errors say what happened and what to do: "Password is too weak. Add a number."
  rather than "Invalid input".
* Placeholder data is labelled as such.

Accessibility checklist
-----------------------

* Text contrast 4.5:1 (3:1 for 18px+ or bold 14px+). ``gray-500`` on white is the
  lightest allowed text.
* All functionality works with the keyboard; tab order follows reading order.
* Landmarks: one ``<header>``, ``<main>`` and ``<footer>`` per page.
* Form fields have labels; errors and status changes are announced.
* Don't rely on colour alone; don't rely on hover alone.

.. _design-enforcement:

How the rules are enforced
--------------------------

``npm run lint`` in ``frontend/`` fails on:

* colours outside the palette, hex or arbitrary colour values,
* ``text-gray-300``/``text-gray-400`` (contrast),
* inline ``style`` props,
* raw ``<button>`` outside ``common.tsx``,
* any icon library other than Lucide,
* accessibility problems (``eslint-plugin-jsx-a11y``).

Everything else in this page is review guidance.
