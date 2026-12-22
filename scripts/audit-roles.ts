// Run with node --env-file=.env --import tsx scripts/audit-roles.ts
// Report IDs for manual review. Never print credentials, session tokens or email addresses.
import { pool } from '../server/db';
import { isRole, resolvePermissions } from '../shared/rolePermissions';

try {
  await pool.begin('read only', async sql => {
    const counts = await sql`
      select case when role in ('Owner','Administrator','Manager','Employee') then role else 'Unknown' end as role,
        count(*)::int as users, count(*) filter (where is_active)::int as active,
        count(*) filter (where tenant_id='00000000-0000-0000-0000-000000000000')::int as pending,
        count(*) filter (where tenant_id='2f6f5ec2-a56f-47d0-887d-c6b9c1bb56ff')::int as legacy
      from better_auth_user group by 1 order by 1`;
    console.table([...counts]);

    const problems = await sql`
      with members as (
        select tenant_id, count(*)::int as member_count, array_agg(id) filter (where role='Owner') as owners,
          count(*) filter (where role='Owner' and is_active) as active_owners
        from better_auth_user
        where tenant_id not in ('00000000-0000-0000-0000-000000000000','2f6f5ec2-a56f-47d0-887d-c6b9c1bb56ff')
        group by tenant_id
      ), recorded as (
        select tenant_id, array_agg(distinct owner_id::text) as company_owners from companies group by tenant_id
      )
      select coalesce(t.id, m.tenant_id) as tenant_id, coalesce(m.member_count, 0) as member_count, m.owners, c.company_owners
      from tenants t full join members m on m.tenant_id=t.id
      left join recorded c on c.tenant_id=t.id
      where t.id is null or (t.is_active and t.id not in
        ('00000000-0000-0000-0000-000000000000','2f6f5ec2-a56f-47d0-887d-c6b9c1bb56ff') and (
        coalesce(m.active_owners, 0) <> 1 or cardinality(m.owners) <> 1
        or (c.company_owners is not null and c.company_owners is distinct from m.owners)))`;
    const policies = await sql`select tenant_id, role, permissions from role_permissions`;
    const invalid = policies.filter(row => {
      if (!isRole(row.role) || row.role === 'Owner') return true;
      try {
        resolvePermissions(row.role, row.permissions);
        return false;
      } catch {
        return true;
      }
    });
    console.log(JSON.stringify({ ownershipReview: [...problems], policiesChecked: policies.length,
      invalidPolicies: invalid.map(row => ({ tenantId: row.tenant_id, role: row.role })) }, null, 2));
    if (problems.length || invalid.length || counts.some(row => row.role === 'Unknown')) process.exitCode = 1;
  });
} finally {
  await pool.end();
}
