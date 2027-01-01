import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {writeFileSync} from 'node:fs';
import {StudentIdCard} from './StudentIdCard';
const url='https://ilmai.study/student-card/school/abcdef12-3456-4321-8abc-1234567890ab';
const branding={orgName:'Fixture School',orgLogoUrl:null,orgAddress:'',idLabel:'Admission No.',principalName:null,principalSignatureUrl:null};
const student={enrollmentId:'private-enrollment',studentId:'private-profile',sectionId:'private-section',fullName:'Fixture Student',photoUrl:null,idNumber:'A-7',classLabel:'Grade 11 / A',guardianName:null};
describe('printable ID card',()=>{
 it('renders a sized QR with quiet zone only for an active locator, no raw IDs',()=>{
  const markup=renderToStaticMarkup(<StudentIdCard student={{...student,qrUrl:url}} branding={branding}/>);
  expect(markup).toContain('<svg');expect(markup).toContain('17mm');expect(markup).toContain('2mm');
  expect(markup).toContain('85.6mm');expect(markup).toContain('54mm');
  expect(markup).not.toContain('private-enrollment');expect(markup).not.toContain('private-profile');
  expect(renderToStaticMarkup(<StudentIdCard student={student} branding={branding}/>)).not.toContain('<svg');
  if(process.env.CARD_QR_PRINT_PATH)writeFileSync(process.env.CARD_QR_PRINT_PATH,markup);
 });
});
