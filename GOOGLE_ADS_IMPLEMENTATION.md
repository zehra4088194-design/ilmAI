# Google Ads Implementation for FREE Users

## Overview
Google AdSense ads are now enabled for FREE tier users across all content-rich pages. PRO/ELITE users remain ad-free.

## Configuration
- **Publisher ID**: `ca-pub-4877865173601332`
- **Ad Slot**: `1339708149`
- **ads.txt**: Located at `/public/ads.txt` with entry: `google.com, pub-4877865173601332, DIRECT, f08c47fec0942fa0`

## How It Works

### SmartAdCard Component
The new `SmartAdCard` component automatically decides which ad to show:
1. **FREE users with marketing consent** → Google AdSense ads
2. **FREE users without consent or if Google Ads fail** → House ads (ilmai.store products)
3. **PRO/ELITE users** → No ads at all

### Cookie Consent
All ads respect the user's cookie consent preferences. If marketing cookies are declined, no ads are shown.

## Pages with Google Ads (1-2 per page)

### Dashboard & Main Pages
- ✅ `/dashboard` - Main dashboard (top, after welcome section)
- ✅ University dashboard view

### Library Pages
- ✅ `/library` - Main library page
- ✅ `/library/[subjectSlug]` - Subject pages
- ✅ `/library/[subjectSlug]/books/[bookSlug]` - Book pages
- ✅ `/library/[subjectSlug]/[chapterSlug]` - Chapter pages
- ✅ `/library/[subjectSlug]/[chapterSlug]/[sectionSlug]` - Section pages

### Past Papers
- ✅ `/past-papers` - Main past papers page
- ✅ `/past-papers/[subjectSlug]` - Subject pages
- ✅ `/past-papers/[subjectSlug]/[chapterSlug]` - Chapter pages

### Study Tools
- ✅ `/flashcards` - Flashcards page
- ✅ Quiz results screen (after completing MCQs)
- ✅ Resource quiz pages (when taking quizzes from library files)

### Content Pages
- ✅ `/blog/[slug]` - Blog post pages (mid-content)

### University Resources
- ✅ `/university-hub/[programSlug]/[yearId]/[subjectId]/resources/[resourceType]` - University resource pages

### Class Library
- ✅ `/class-library/[classSlug]/[subjectId]/resources/[resourceType]` - Class-specific resource pages

## Components Created

### 1. GoogleAdCard (`src/components/features/ads/GoogleAdCard.tsx`)
- Renders Google AdSense ads
- Handles cookie consent
- Loads AdSense script once per session
- Supports fluid and fixed formats

### 2. SmartAdCard (`src/components/features/ads/SmartAdCard.tsx`)
- Intelligently chooses between Google Ads and house ads
- Checks user subscription tier
- Falls back gracefully if Google Ads aren't available
- Maintains consistent UI regardless of ad type

## Technical Details

### User Tier Detection
The system checks `profile.subscription_tier`:
- `FREE` or `null` → Shows ads
- `PRO` or `ELITE` → No ads

### Ad Placement Strategy
- **One ad per page** on most pages
- Positioned naturally within content flow
- Card-style container matching site design
- Not intrusive - doesn't block main content

### Performance
- AdSense script loaded once per session
- Lazy loading - only loads when user has consent
- No blocking of page render
- Graceful fallback if ads fail to load

## Testing Checklist

To verify the implementation:
1. Login as a FREE user with marketing consent → Should see Google Ads
2. Login as a FREE user without marketing consent → Should see house ads or nothing
3. Login as a PRO/ELITE user → Should see NO ads
4. Visit `/ads.txt` in browser → Should show the Google Ads verification line
5. Check browser console → No errors related to ads

## Revenue Impact
- All FREE users now contribute to revenue through ad impressions/clicks
- PRO/ELITE users continue to pay subscription fees with ad-free experience
- Clear upgrade path: "Upgrade to Pro" banner still shown to FREE users

## Future Enhancements
- Add more ad slots on high-traffic pages if needed
- A/B test different ad formats (fluid vs. rectangle)
- Track ad performance metrics
- Add contextual targeting based on page content
