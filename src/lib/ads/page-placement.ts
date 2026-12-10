/** Keep ads off interactive assessment, minors' areas, account, payment and admin routes. */
export function showManagedPageAds(path:string){
 if(!path.startsWith('/'))return false;
 return !/^\/(?:kids|admin|school-admin|college-admin|login|register|signup|auth|onboarding|settings|profile|account|pricing|billing|payment|payments|checkout|exam|exams|quiz|quizzes|full-test|resource-test-builder|smart-book-practice|calls|messages|seller|teacher\/tests)(?:\/|$)/i.test(path)
 && !/(?:^|\/)(?:take-test|test-taking|photo-test|shared-tests|attempt|exam|checkout|payment|payments|reset-password)(?:\/|$)/i.test(path);
}
