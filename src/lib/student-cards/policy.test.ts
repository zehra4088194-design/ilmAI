import {describe,expect,it} from 'vitest';
import {isStudentCardPath,studentCardPath,validCardToken} from './policy';
const token='abcdef12-3456-4321-8abc-1234567890ab';
describe('opaque student QR routing',()=>{
 it('accepts only exact school or college paths with random v4 locators',()=>{
  expect(isStudentCardPath(studentCardPath('school',token))).toBe(true);
  expect(isStudentCardPath(studentCardPath('college',token))).toBe(true);
  for(const x of ['//example.com/student-card/school/'+token,'/student-card/admin/'+token,'/student-card/school/'+token+'?phone=123','/student-card/school/'+token+'/','/student-card/school/%2F'+token,'/student-card/school/student-id'])expect(isStudentCardPath(x)).toBe(false);
  expect(validCardToken(token.replace('4321','1321'))).toBe(false);
 });
});
