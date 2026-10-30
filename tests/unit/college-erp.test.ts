import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ADMISSION_FILE_RULES,
  publicCollegeAdmissionSchema,
  safeAdmissionFileName,
} from '@/lib/college-erp/admission-validation';

const validAdmission = {
  organizationId: '11111111-1111-4111-8111-111111111111',
  campusId: '',
  academicYearId: '',
  applicantName: 'Ayesha Khan',
  dateOfBirth: '2007-04-08',
  gender: 'female' as const,
  applyingForProgram: 'BS Computer Science',
  guardianName: 'Sara Khan',
  guardianEmail: 'sara@example.com',
  guardianPhone: '+92 300 1234567',
  previousInstitution: '',
  notes: '',
};

describe('public college admission validation', () => {
  it('accepts a complete valid application', () => {
    expect(publicCollegeAdmissionSchema.parse(validAdmission).applyingForProgram).toBe('BS Computer Science');
  });

  it('rejects invalid tenant IDs and contact details', () => {
    expect(() => publicCollegeAdmissionSchema.parse({
      ...validAdmission,
      organizationId: 'not-a-tenant',
      guardianEmail: 'invalid',
    })).toThrow();
  });

  it('sanitizes storage names and keeps the free-tier file cap bounded', () => {
    expect(safeAdmissionFileName('../../Birth Card (final).pdf')).toBe('.._.._Birth_Card_final_.pdf');
    expect(ADMISSION_FILE_RULES.maxFiles).toBe(3);
    expect(ADMISSION_FILE_RULES.maxBytes).toBe(5 * 1024 * 1024);
  });
});

describe('college ERP migration security contract', () => {
  const migration = readFileSync(
    join(process.cwd(), 'supabase/migrations/20260812090000_college_erp_core.sql'),
    'utf8',
  );

  it('enables RLS on every college table', () => {
    const tables = [...migration.matchAll(/create table if not exists public\.(college_[a-z_]+)/g)]
      .map((match) => match[1]);
    expect(tables.length).toBeGreaterThan(20);
    for (const table of tables) {
      expect(migration).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it('contains composite tenant constraints and blocks admin owner escalation', () => {
    expect(migration).toContain('college_attendance_section_tenant_fk');
    expect(migration).toContain('college_payments_invoice_tenant_fk');
    expect(migration).toContain("member_role <> 'owner'");
  });
});

describe('college ERP data-layer boundary', () => {
  function collect(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return collect(full);
      return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
    });
  }

  it('never imports the legacy college portal layer', () => {
    const offenders = collect(join(process.cwd(), 'src/lib/college-erp')).filter((file) =>
      /from '@\/lib\/college\//.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
