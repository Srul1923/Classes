import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding dev database...')

  // ── Season ───────────────────────────────────────────────────────────────
  const season = await prisma.season.upsert({
    where: { name: '2025-2026' },
    update: {},
    create: {
      name: '2025-2026',
      start_date: new Date('2025-09-01'),
      end_date: new Date('2026-06-30'),
      is_active: true,
    },
  })

  // ── Groups ───────────────────────────────────────────────────────────────
  const [groupBeginners, groupAdvanced, groupAdults] = await Promise.all([
    prisma.group.upsert({
      where: { legacy_id: 'dev-group-1' },
      update: {},
      create: { legacy_id: 'dev-group-1', name: 'מתחילים', category: 'ice' },
    }),
    prisma.group.upsert({
      where: { legacy_id: 'dev-group-2' },
      update: {},
      create: { legacy_id: 'dev-group-2', name: 'מתקדמים', category: 'ice' },
    }),
    prisma.group.upsert({
      where: { legacy_id: 'dev-group-3' },
      update: {},
      create: { legacy_id: 'dev-group-3', name: 'בוגרים', category: 'ice' },
    }),
  ])

  // ── Coaches ──────────────────────────────────────────────────────────────
  const [coachYardan, coachMichal, coachAvi] = await Promise.all([
    prisma.coach.upsert({
      where: { legacy_id: 'dev-coach-1' },
      update: {},
      create: { legacy_id: 'dev-coach-1', name: 'ירדן כהן', phone: '050-1111111' },
    }),
    prisma.coach.upsert({
      where: { legacy_id: 'dev-coach-2' },
      update: {},
      create: { legacy_id: 'dev-coach-2', name: 'מיכל לוי', phone: '050-2222222' },
    }),
    prisma.coach.upsert({
      where: { legacy_id: 'dev-coach-3' },
      update: {},
      create: { legacy_id: 'dev-coach-3', name: 'אבי שמיר', phone: '050-3333333' },
    }),
  ])

  // ── GroupSeasons ──────────────────────────────────────────────────────────
  const gsBeginners = await prisma.groupSeason.upsert({
    where: { group_id_season_id: { group_id: groupBeginners.id, season_id: season.id } },
    update: {},
    create: {
      legacy_id: 'dev-gs-1',
      group_id: groupBeginners.id,
      season_id: season.id,
      schedule: [
        { day_of_week: 'ראשון', start_time: '16:00', end_time: '17:00', location: 'חולון', lesson_category: 'ice' },
        { day_of_week: 'שלישי', start_time: '16:00', end_time: '17:00', location: 'חולון', lesson_category: 'ice' },
      ],
      enrollment_options: [
        { name: '2 ימים', days_included: ['ראשון', 'שלישי'] },
      ],
    },
  })

  const gsAdvanced = await prisma.groupSeason.upsert({
    where: { group_id_season_id: { group_id: groupAdvanced.id, season_id: season.id } },
    update: {},
    create: {
      legacy_id: 'dev-gs-2',
      group_id: groupAdvanced.id,
      season_id: season.id,
      schedule: [
        { day_of_week: 'ראשון', start_time: '17:00', end_time: '18:30', location: 'חולון', lesson_category: 'ice' },
        { day_of_week: 'שלישי', start_time: '17:00', end_time: '18:30', location: 'חולון', lesson_category: 'ice' },
        { day_of_week: 'חמישי', start_time: '17:00', end_time: '18:30', location: 'חולון', lesson_category: 'ice' },
      ],
      enrollment_options: [
        { name: '2 ימים', days_included: ['ראשון', 'שלישי'] },
        { name: '3 ימים', days_included: ['ראשון', 'שלישי', 'חמישי'] },
      ],
    },
  })

  const gsAdults = await prisma.groupSeason.upsert({
    where: { group_id_season_id: { group_id: groupAdults.id, season_id: season.id } },
    update: {},
    create: {
      legacy_id: 'dev-gs-3',
      group_id: groupAdults.id,
      season_id: season.id,
      schedule: [
        { day_of_week: 'שישי', start_time: '09:00', end_time: '11:00', location: 'חולון', lesson_category: 'ice' },
      ],
      enrollment_options: [],
    },
  })

  // ── GroupSeason ↔ Coach assignments ───────────────────────────────────────
  for (const [gsId, coachId] of [
    [gsBeginners.id, coachYardan.id],
    [gsBeginners.id, coachMichal.id],
    [gsAdvanced.id, coachYardan.id],
    [gsAdvanced.id, coachAvi.id],
    [gsAdults.id, coachMichal.id],
  ] as [string, string][]) {
    await prisma.groupSeasonCoach.upsert({
      where: { group_season_id_coach_id: { group_season_id: gsId, coach_id: coachId } },
      update: {},
      create: { group_season_id: gsId, coach_id: coachId },
    })
  }

  // ── PricingPlans ──────────────────────────────────────────────────────────
  // Beginners — all joining months use same price for dev simplicity
  for (const month of [9, 10, 11, 12, 1, 2, 3, 4, 5, 6]) {
    await prisma.pricingPlan.upsert({
      where: { legacy_id: `dev-pp-beginners-${month}` },
      update: {},
      create: {
        legacy_id: `dev-pp-beginners-${month}`,
        group_season_id: gsBeginners.id,
        joining_month: month,
        monthly_full_price: 450,
        monthly_direct_debit_price: 400,
        annual_full_payment_price: 3800,
      },
    })
  }

  // Advanced — 2-day option
  for (const month of [9, 10, 11, 12, 1, 2, 3, 4, 5, 6]) {
    await prisma.pricingPlan.upsert({
      where: { legacy_id: `dev-pp-advanced-2d-${month}` },
      update: {},
      create: {
        legacy_id: `dev-pp-advanced-2d-${month}`,
        group_season_id: gsAdvanced.id,
        enrollment_option: '2 ימים',
        joining_month: month,
        monthly_full_price: 500,
        monthly_direct_debit_price: 450,
        annual_full_payment_price: 4200,
      },
    })
    await prisma.pricingPlan.upsert({
      where: { legacy_id: `dev-pp-advanced-3d-${month}` },
      update: {},
      create: {
        legacy_id: `dev-pp-advanced-3d-${month}`,
        group_season_id: gsAdvanced.id,
        enrollment_option: '3 ימים',
        joining_month: month,
        monthly_full_price: 650,
        monthly_direct_debit_price: 580,
        annual_full_payment_price: 5500,
      },
    })
  }

  // Adults
  for (const month of [9, 10, 11, 12, 1, 2, 3, 4, 5, 6]) {
    await prisma.pricingPlan.upsert({
      where: { legacy_id: `dev-pp-adults-${month}` },
      update: {},
      create: {
        legacy_id: `dev-pp-adults-${month}`,
        group_season_id: gsAdults.id,
        joining_month: month,
        monthly_full_price: 550,
        monthly_direct_debit_price: 490,
        annual_full_payment_price: 4600,
      },
    })
  }

  // ── Students + Guardians ──────────────────────────────────────────────────
  const studentData = [
    { first: 'דניאל', last: 'אברהם', phone: '052-1001001', gender: 'male' as const,  birth: '2015-03-12', guardian: { name: 'רחל אברהם', phone: '052-9001001', rel: 'אמא' }, gs: gsBeginners.id, option: '2 ימים' },
    { first: 'נועה',   last: 'לוי',    phone: '052-1002002', gender: 'female' as const, birth: '2013-07-20', guardian: { name: 'יוסי לוי',   phone: '052-9002002', rel: 'אבא' }, gs: gsAdvanced.id, option: '3 ימים' },
    { first: 'יוסי',  last: 'כהן',    phone: '052-1003003', gender: 'male' as const,  birth: '2016-01-05', guardian: { name: 'דינה כהן',   phone: '052-9003003', rel: 'אמא' }, gs: gsBeginners.id, option: '2 ימים' },
    { first: 'שירה',  last: 'מזרחי',  phone: '052-1004004', gender: 'female' as const, birth: '2000-11-30', guardian: null,                                                         gs: gsAdults.id,   option: null        },
    { first: 'אריאל', last: 'ברק',    phone: '052-1005005', gender: 'male' as const,  birth: '2012-05-17', guardian: { name: 'מיה ברק',    phone: '052-9005005', rel: 'אמא' }, gs: gsAdvanced.id, option: '2 ימים' },
  ]

  const students: { id: string; groupSeasonId: string; option: string | null }[] = []

  for (let i = 0; i < studentData.length; i++) {
    const d = studentData[i]
    const legacyId = `dev-student-${i + 1}`

    const student = await prisma.student.upsert({
      where: { legacy_id: legacyId },
      update: {},
      create: {
        legacy_id: legacyId,
        first_name: d.first,
        last_name: d.last,
        phone: d.phone,
        gender: d.gender,
        birth_date: new Date(d.birth),
        status: 'active',
      },
    })

    if (d.guardian) {
      const guardian = await prisma.guardian.upsert({
        where: { id: `dev-guardian-${i + 1}` },
        update: {},
        create: {
          id: `dev-guardian-${i + 1}`,
          full_name: d.guardian.name,
          phone: d.guardian.phone,
          relationship: d.guardian.rel,
        },
      })

      await prisma.studentGuardian.upsert({
        where: { student_id_guardian_id: { student_id: student.id, guardian_id: guardian.id } },
        update: {},
        create: { student_id: student.id, guardian_id: guardian.id, is_primary: true },
      })
    }

    students.push({ id: student.id, groupSeasonId: d.gs, option: d.option })
  }

  // ── Enrollments ───────────────────────────────────────────────────────────
  const enrollments: string[] = []

  for (let i = 0; i < students.length; i++) {
    const s = students[i]
    const legacyId = `dev-enrollment-${i + 1}`

    const enrollment = await prisma.enrollment.upsert({
      where: { legacy_id: legacyId },
      update: {},
      create: {
        legacy_id: legacyId,
        student_id: s.id,
        group_season_id: s.groupSeasonId,
        enrollment_option: s.option ?? undefined,
        pricing_track: 'monthly_full_price',
        joining_month: 9,
        joining_year: 2025,
        status: 'active',
      },
    })

    enrollments.push(enrollment.id)
  }

  // ── Charges (Oct + Nov 2025 for each enrollment) ──────────────────────────
  const chargePrices = [450, 500, 450, 550, 500]

  for (let i = 0; i < enrollments.length; i++) {
    for (const [year, month, label] of [[2025, 10, 'אוקטובר 2025'], [2025, 11, 'נובמבר 2025']] as [number, number, string][]) {
      await prisma.charge.upsert({
        where: { id: `dev-charge-${i + 1}-${month}` },
        update: {},
        create: {
          id: `dev-charge-${i + 1}-${month}`,
          enrollment_id: enrollments[i],
          type: 'monthly_fee',
          description: `דמי חוג — ${label}`,
          period_year: year,
          period_month: month,
          amount_due: chargePrices[i],
          due_date: new Date(`${year}-${String(month).padStart(2, '0')}-01`),
        },
      })
    }
  }

  // ── Payments (first 3 students paid October) ──────────────────────────────
  for (let i = 0; i < 3; i++) {
    const payment = await prisma.payment.upsert({
      where: { legacy_id: `dev-payment-${i + 1}` },
      update: {},
      create: {
        legacy_id: `dev-payment-${i + 1}`,
        student_id: students[i].id,
        amount: chargePrices[i],
        payment_date: new Date('2025-10-05'),
        method: 'bank_transfer',
        description: 'תשלום אוקטובר 2025',
        source: 'manual',
      },
    })

    const charge = await prisma.charge.findUnique({ where: { id: `dev-charge-${i + 1}-10` } })
    if (charge) {
      await prisma.paymentAllocation.create({
        data: {
          payment_id: payment.id,
          charge_id: charge.id,
          amount: chargePrices[i],
        },
      })
      await prisma.charge.update({
        where: { id: charge.id },
        data: { amount_paid: chargePrices[i], status: 'paid' },
      })
    }
  }

  // ── Lessons (2 lessons in October for each GroupSeason) ───────────────────
  const lessonData = [
    { gs: gsBeginners.id, date: '2025-10-06', coaches: [coachYardan.id, coachMichal.id] },
    { gs: gsBeginners.id, date: '2025-10-08', coaches: [coachYardan.id] },
    { gs: gsAdvanced.id,  date: '2025-10-06', coaches: [coachYardan.id, coachAvi.id] },
    { gs: gsAdvanced.id,  date: '2025-10-08', coaches: [coachAvi.id] },
    { gs: gsAdults.id,    date: '2025-10-10', coaches: [coachMichal.id] },
  ]

  const lessons: { id: string; gsId: string }[] = []

  for (let i = 0; i < lessonData.length; i++) {
    const d = lessonData[i]
    const isAdults = d.gs === gsAdults.id

    const lesson = await prisma.lesson.upsert({
      where: { legacy_id: `dev-lesson-${i + 1}` },
      update: {},
      create: {
        legacy_id: `dev-lesson-${i + 1}`,
        group_season_id: d.gs,
        date: new Date(d.date),
        start_time: isAdults ? '09:00' : '16:00',
        end_time: isAdults ? '11:00' : '17:30',
        location: 'חולון',
        category: 'ice',
        status: 'scheduled',
      },
    })

    for (const coachId of d.coaches) {
      await prisma.lessonCoach.upsert({
        where: { lesson_id_coach_id: { lesson_id: lesson.id, coach_id: coachId } },
        update: {},
        create: { lesson_id: lesson.id, coach_id: coachId },
      })
    }

    lessons.push({ id: lesson.id, gsId: d.gs })
  }

  // ── Attendance ────────────────────────────────────────────────────────────
  // Match students to their group season's lessons
  for (const student of students) {
    const studentLessons = lessons.filter(l => l.gsId === student.groupSeasonId)
    for (let li = 0; li < studentLessons.length; li++) {
      const lesson = studentLessons[li]
      // Alternate present/absent for realistic seed data
      const status = li % 3 === 2 ? 'absent' : 'present'
      await prisma.attendance.upsert({
        where: { student_id_lesson_id: { student_id: student.id, lesson_id: lesson.id } },
        update: {},
        create: {
          student_id: student.id,
          lesson_id: lesson.id,
          lesson_date: (await prisma.lesson.findUnique({ where: { id: lesson.id } }))!.date,
          status,
        },
      })
    }
  }

  // ── System Settings ───────────────────────────────────────────────────────
  await prisma.systemSetting.upsert({
    where: { key: 'admin_security_emails' },
    update: {},
    create: {
      key: 'admin_security_emails',
      value: 'admin@example.com',
      description: 'Comma-separated list of emails that receive security alerts',
    },
  })

  console.log('✅ Seed complete.')
  console.log(`   Season:      ${season.name}`)
  console.log(`   Groups:      3 (מתחילים, מתקדמים, בוגרים)`)
  console.log(`   Coaches:     3`)
  console.log(`   GroupSeasons: 3`)
  console.log(`   Students:    ${students.length}`)
  console.log(`   Enrollments: ${enrollments.length}`)
  console.log(`   Lessons:     ${lessons.length}`)
}

main()
  .catch(e => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
