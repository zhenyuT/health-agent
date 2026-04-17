# Food Health Agent MVP PRD

## 1. Product Positioning

This product is an AI food and nutrition assistant focused on one job:

Help users decide what to eat, understand why, and keep the plan sustainable over time.

The product should not behave like a generic chatbot. It should behave like a goal-oriented health assistant with structured tools, user profile memory, and continuous feedback.

## 2. Target Users

Primary users:

- People trying to lose fat
- People trying to eat healthier day to day
- Users with simple dietary constraints
- Busy office workers relying on takeout

Secondary users:

- Parents planning meals for children
- Fitness users tracking protein and calories
- Users managing mild chronic conditions with food habits

For MVP, focus on:

- Adults
- Chinese-language usage
- General healthy eating, fat loss, and light nutrition management

## 3. Product Goals

The MVP should let a user:

1. Tell the system who they are and what their goal is
2. Ask food and nutrition questions naturally
3. Receive a one-week meal plan tailored to their profile
4. Record what they ate and get a nutrition summary
5. Get daily feedback that helps them improve tomorrow

## 4. Non-Goals For MVP

Do not include these in v1:

- Deep medical diagnosis
- Direct treatment advice
- Real wearable integration
- Enterprise nutrition workflow
- Large recipe marketplace
- Full OCR-based packaged food parsing
- Highly accurate gram-level calorie estimation from images

## 5. Core Product Principles

- Personalized: advice should depend on profile and goal
- Actionable: every answer should help the user decide what to do next
- Structured: plans and analysis should be generated from tools and rules, not only free-form model text
- Continuous: the product should improve from logs and user history
- Guardrailed: health-sensitive answers must include safe boundaries

## 6. MVP Feature Scope

### A. Health Profile

Collect and store:

- Age
- Sex
- Height
- Weight
- Goal: lose fat / maintain / gain muscle / eat healthier
- Activity level
- Dietary preference: normal / vegetarian / high-protein / low-carb
- Allergies and foods to avoid
- Health tags: high blood sugar / high uric acid / high blood pressure / none

Purpose:

- Personalize all later recommendations
- Support safe rule-based filtering

### B. AI Chat

User can ask:

- What should I eat for breakfast?
- Is this lunch healthy?
- Can I eat fruit at night?
- Help me plan tomorrow's meals

The assistant should:

- Use profile context when available
- Ask for missing information when needed
- Prefer concise, actionable answers
- Route certain intents into tools

### C. Weekly Meal Plan

Generate a 7-day meal plan based on:

- Goal
- Calorie target
- Meal preference
- Budget / cooking effort if provided

Output should include:

- Breakfast / lunch / dinner / snack
- Short reasoning
- Daily total calorie estimate
- Protein / carb / fat rough balance
- Regenerate option

### D. Meal Nutrition Analysis

Support text input first:

- "I ate two eggs, one bowl of oatmeal, and a banana"
- "麻辣烫，牛肉，豆腐，青菜，粉丝"

Output:

- Estimated calories
- Protein / fat / carbohydrate
- Key nutritional observations
- Suggestions for improvement

### E. Daily Food Log

User can save meals by time:

- Breakfast
- Lunch
- Dinner
- Snack

The system should show:

- Today's total estimated calories
- Macro trend
- Whether intake is aligned with goal

### F. AI Daily Report

At end of day, generate:

- Summary of intake
- What was done well
- What was excessive or lacking
- One or two concrete suggestions for tomorrow

## 7. Core User Flows

### Flow 1: First-time User

1. Open app
2. See assistant welcome and feature cards
3. Enter health profile
4. Ask first question or generate weekly plan

### Flow 2: Meal Planning

1. User taps weekly plan
2. System reads profile
3. System generates plan
4. User saves or regenerates

### Flow 3: Meal Logging

1. User enters meal description
2. System analyzes nutrition
3. User confirms save
4. Dashboard updates daily totals

### Flow 4: Daily Review

1. User opens report or receives generated summary
2. System uses same-day food logs
3. System produces daily review and next-day suggestion

## 8. Homepage Information Architecture

Top area:

- AI welcome banner
- Short personalized greeting

Main cards:

- Weekly Meal Plan
- Food Advice
- Nutrition Analysis
- Health Profile
- Daily Report

Suggested prompts:

- What is a healthier breakfast?
- Help me plan a fat-loss lunch
- Is my dinner too high in calories?
- What foods are high in protein?

Bottom input area:

- Text input
- Image upload placeholder for future phase
- Quick jump to records

## 9. Success Metrics

MVP success metrics:

- Profile completion rate
- Weekly plan generation rate
- Meal log count per active user
- Daily report open rate
- 7-day retention for users with 3+ meal logs

## 10. Safety and Trust Boundaries

The app must not:

- Claim diagnosis
- Replace clinician advice
- Give dangerous caloric restriction plans
- Give disease-specific advice without caveat

The app should:

- Encourage professional care for high-risk situations
- Mark estimates as estimates
- Distinguish nutrition suggestions from medical advice
