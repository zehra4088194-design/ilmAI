import { describe, expect, it } from 'vitest';
import { needsProfileCompletion, studentProfileRequirements, studentCompletionPath, safeProfileCompletionNext, validEarlyLearningClass } from './checkProfileComplete';

const student = { role: 'student', gender: 'girl', grade_level: 'GRADE_9', education_level: 'school' };
describe('required student class and gender', () => {
  it('requires each missing field, independently of old completion flags', () => {
    expect(studentProfileRequirements({ ...student, gender: null })).toEqual({ needsClass: false, needsGender: true });
    expect(studentProfileRequirements({ ...student, grade_level: null })).toEqual({ needsClass: true, needsGender: false });
    expect(needsProfileCompletion({ ...student, gender: 'invalid' })).toBe(true);
    expect(needsProfileCompletion(student)).toBe(false);
  });
  it('accepts all supported high-school and Cambridge grades', () => {
    for (const grade of ['GRADE_9','GRADE_10','GRADE_11','GRADE_12','O_LEVEL','A_LEVEL']) {
      expect(needsProfileCompletion({ ...student, grade_level: grade })).toBe(false);
    }
    expect(needsProfileCompletion({ ...student, grade_level: 'not-a-class' })).toBe(true);
  });
  it('requires both university program and semester instead of a false school grade', () => {
    const uni = { ...student, education_level: 'university', grade_level: null, university_program: 'BS', university_semester: 'Semester 3' };
    expect(needsProfileCompletion(uni)).toBe(false);
    expect(needsProfileCompletion({ ...uni, university_semester: '  ' })).toBe(true);
    expect(needsProfileCompletion({ ...uni, gender: null })).toBe(true);
  });
  it('supports nursery through lower grades without replacing the legacy grade enum', () => {
    for (const grade of ['PRESCHOOL','NURSERY','KG','GRADE_1','GRADE_2','GRADE_3','GRADE_4','GRADE_5','GRADE_6','GRADE_7','GRADE_8']) {
      expect(needsProfileCompletion({ ...student, grade_level: null, early_learning_class: grade })).toBe(false);
    }
    expect(validEarlyLearningClass('NOT_ENROLLED', '2024-01-01')).toBe(true);
    expect(validEarlyLearningClass('NOT_ENROLLED', '2000-01-01')).toBe(false);
    expect(validEarlyLearningClass('NOT_ENROLLED', null)).toBe(false);
  });
  it('keeps non-student roles exempt and protects internal return URLs', () => {
    for(const role of ['parent','teacher','principal','admin']) expect(needsProfileCompletion({ role })).toBe(false);
    expect(studentCompletionPath('/projects/space-exploration?entry=moon')).toContain('next=');
    for (const bad of ['//evil.example','/\\evil.example','https://evil.example','/onboarding/class','/api/ai/chat','/login']) {
      expect(safeProfileCompletionNext(bad)).toBe('/dashboard');
    }
  });
});
