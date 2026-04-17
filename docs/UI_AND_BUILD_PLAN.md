# Food Health Agent UI and Build Plan

## 1. v1 Screens

### Home

Purpose:

- Entry point
- Surface main capabilities
- Encourage first question

Sections:

- Welcome hero with avatar and short promise
- Large primary card: weekly meal plan
- Secondary cards: food advice, nutrition analysis, health profile, daily report
- Suggested prompts
- Bottom chat composer

### Profile

Purpose:

- Collect structured user data

Sections:

- Basic body info
- Goal selection
- Health tags
- Preference and avoid-food selections
- Calculated calorie target preview

### Chat

Purpose:

- Natural language interaction
- Tool-backed responses

Sections:

- Message list
- Result cards inline
- Quick actions under answers

### Weekly Plan

Purpose:

- Show one-week structured meal plan

Sections:

- Goal summary
- Daily cards
- Regenerate action
- Save action

### Daily Report

Purpose:

- Reflect intake and coach next step

Sections:

- Today summary
- Macro totals
- Good points
- Risk points
- Tomorrow suggestion

## 2. Design Direction

The reference image suggests:

- soft gradient cards
- rounded surfaces
- light warm palette
- approachable health-assistant tone

Recommended design system:

- Background: warm off-white
- Accent 1: peach
- Accent 2: mint
- Accent 3: light coral
- Text: dark neutral, not pure black
- Radius: large and consistent
- Shadows: soft and low-contrast

Do not make the interface too clinical or too enterprise-heavy.

## 3. Content Design

Homepage copy examples:

- Title: Your personal AI food health assistant
- Subtitle: Ask about meals, calories, and healthier choices any time

Primary cards:

- Weekly Meal Plan
- Smart Food Advice
- Calorie and Nutrition Analysis
- Health Profile
- AI Daily Report

Suggested prompts:

- What should I eat for a healthier breakfast?
- Help me make a fat-loss lunch plan
- Is my dinner too heavy?
- Which foods are high in protein but easy to buy?

## 4. Coding Roadmap

### Step 1

Scaffold the Next.js app with:

- TypeScript
- Tailwind
- App Router

### Step 2

Build the homepage first:

- hero
- cards
- prompt list
- bottom composer

### Step 3

Build profile page:

- form
- chips/selectors
- local mock persistence

### Step 4

Build nutrition analysis and plan pages with mock data:

- sample meal analysis
- sample weekly plan

### Step 5

Add API routes and typed data models

### Step 6

Integrate real AI and persistence

## 5. Suggested Build Sequence For This Repo

Because the repo is empty, the most practical order is:

1. Create a front-end app shell
2. Build the visual system from the homepage reference
3. Add typed mock data and navigation
4. Add profile storage and local workflow
5. Replace mock logic with real services

## 6. Definition of Done For v1 Demo

A usable demo should support:

- Viewing a polished homepage
- Filling out a health profile
- Generating a weekly meal plan from mock logic
- Entering a meal and seeing nutrition analysis
- Viewing a daily report page with sample data

At that point, the product is credible enough to demo, test with users, and iterate.
