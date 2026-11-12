import bcrypt from 'bcryptjs';
import type { InteractionRecord, StoreRepository, UserRecord } from './types.js';

export async function seedDatabaseIfEmpty(store: StoreRepository): Promise<void> {
  const existingCount = await store.countUsers();
  if (existingCount > 0) return;

  const passwordHash = await bcrypt.hash('KindredDemo!2026', 10);
  const now = new Date('2026-11-01T08:00:00.000Z').toISOString();
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const users: UserRecord[] = [
    {
      id: 'usr-neha',
      handle: 'neha_kapoor',
      email: 'neha@kindred.local',
      passwordHash,
      displayName: 'Neha Kapoor',
      age: 27,
      city: 'Bengaluru',
      neighborhood: 'Indiranagar',
      jobTitle: 'Product Designer at a transit studio',
      education: 'NID Ahmedabad',
      height: '5 ft 5 in',
      intent: 'Intentional dating',
      dealbreakers: {
        minAge: 25,
        maxAge: 34,
        sameCityOnly: true,
        preferredIntent: 'Any',
      },
      rosesRemaining: 2,
      roseResetAt: nextWeek,
      standoutEligible: false,
      photos: [
        {
          id: 'ph-neha-1',
          url: '/media/profiles/neha-cafe.jpg',
          caption: '7:30 a.m. corner table on 12th Main before emails start',
        },
      ],
      prompts: [
        {
          id: 'pr-neha-1',
          question: 'My simple Sunday ritual',
          answer:
            'Walk twenty minutes to the corner darshini for filter coffee in steel tumblers, then spend an hour reading paperback short stories with zero tabs open.',
        },
        {
          id: 'pr-neha-2',
          question: 'An opinion I stand by at dinner',
          answer:
            'Voice notes longer than two minutes should come with timestamps. If there is a plot twist, tell me which minute it starts.',
        },
        {
          id: 'pr-neha-3',
          question: 'Green flags I notice right away',
          answer:
            'You remember which train station coffee stall actually has cardamom, and you return borrowed books without dog-earing the spine.',
        },
      ],
      createdAt: now,
    },
    {
      id: 'usr-samir',
      handle: 'samir_patel',
      email: 'samir@kindred.local',
      passwordHash,
      displayName: 'Samir Patel',
      age: 29,
      city: 'Bengaluru',
      neighborhood: 'Koramangala',
      jobTitle: 'Acoustic Engineer & Crate Digger',
      education: 'IIT Bombay',
      height: '5 ft 10 in',
      intent: 'Long-term relationship',
      dealbreakers: {
        minAge: 24,
        maxAge: 33,
        sameCityOnly: true,
        preferredIntent: 'Any',
      },
      rosesRemaining: 1,
      roseResetAt: nextWeek,
      standoutEligible: true,
      photos: [
        {
          id: 'ph-samir-1',
          url: '/media/profiles/samir-vinyl.jpg',
          caption: 'Saturday crate dig in Church Street after the rain',
        },
      ],
      prompts: [
        {
          id: 'pr-samir-1',
          question: 'The small habit I picked up from a friend',
          answer:
            'Keeping a pocket notebook solely for overheard market prices and weird street signs. Half the pages make no sense a month later.',
        },
        {
          id: 'pr-samir-2',
          question: 'Together, we could easily waste an afternoon',
          answer:
            'Testing cheap stereo speakers with old Asha Bhosle LPs, then arguing over which bakery makes the flakiest khara biscuit.',
        },
        {
          id: 'pr-samir-3',
          question: 'Ask me about the worst meal I ever cooked',
          answer:
            'Tried improvising Thai green curry using mint leaves because I skipped reading the label. Still ate two bowls out of sheer stubbornness.',
        },
      ],
      createdAt: now,
    },
    {
      id: 'usr-ananya',
      handle: 'ananya_rao',
      email: 'ananya@kindred.local',
      passwordHash,
      displayName: 'Ananya Rao',
      age: 26,
      city: 'Bengaluru',
      neighborhood: 'Malleshwaram',
      jobTitle: 'Ceramicist & Cookbook Editor',
      education: 'St. Xavier College',
      height: '5 ft 4 in',
      intent: 'Long-term relationship',
      dealbreakers: {
        minAge: 24,
        maxAge: 33,
        sameCityOnly: true,
        preferredIntent: 'Any',
      },
      rosesRemaining: 2,
      roseResetAt: nextWeek,
      standoutEligible: true,
      photos: [
        {
          id: 'ph-ananya-1',
          url: '/media/profiles/ananya-pottery.jpg',
          caption: 'Wednesday evening throwing bowls that wobble slightly less each week',
        },
      ],
      prompts: [
        {
          id: 'pr-ananya-1',
          question: 'Something that takes me two tries every week',
          answer:
            'Centering two kilos of stoneware clay before 9 a.m. Tuesday went sideways, Thursday came out symmetrical enough for soup.',
        },
        {
          id: 'pr-ananya-2',
          question: 'Best spot in my neighborhood after rain',
          answer:
            'The stone bench behind the old Malleshwaram flower market where wet jasmine smells louder than the traffic.',
        },
        {
          id: 'pr-ananya-3',
          question: 'Green flags I notice right away',
          answer:
            'People who tell waiters the exact spice level they want and split the last gulab jamun without fake politeness.',
        },
      ],
      createdAt: now,
    },
    {
      id: 'usr-kabir',
      handle: 'kabir_verma',
      email: 'kabir@kindred.local',
      passwordHash,
      displayName: 'Kabir Verma',
      age: 30,
      city: 'Bengaluru',
      neighborhood: 'Sadashivanagar',
      jobTitle: 'Hydrology Researcher & Trail Runner',
      education: 'IISc Bengaluru',
      height: '5 ft 11 in',
      intent: 'Intentional dating',
      dealbreakers: {
        minAge: 25,
        maxAge: 35,
        sameCityOnly: true,
        preferredIntent: 'Any',
      },
      rosesRemaining: 2,
      roseResetAt: nextWeek,
      standoutEligible: true,
      photos: [
        {
          id: 'ph-kabir-1',
          url: '/media/profiles/kabir-trail.jpg',
          caption: '6 a.m. ridge walk with Biscuit before the mist burns off',
        },
      ],
      prompts: [
        {
          id: 'pr-kabir-1',
          question: 'A quiet place I go when the week gets loud',
          answer:
            'Nandi foothills side trail at 5:45 a.m. with my indie dog Biscuit, who still insists on sniffing every single eucalyptus root.',
        },
        {
          id: 'pr-kabir-2',
          question: 'An opinion I stand by at dinner',
          answer:
            'Cardamom belongs in tea and kheer, never hiding inside plain salted fries. Some boundaries keep the table peaceful.',
        },
        {
          id: 'pr-kabir-3',
          question: 'Together, we could easily waste an afternoon',
          answer:
            'Mapping every lakeshore footpath on paper, packing peanut chikki, and taking the wrong bus back on purpose.',
        },
      ],
      createdAt: now,
    },
  ];

  for (const user of users) {
    await store.createUser(user);
  }

  const seededInteractions: InteractionRecord[] = [
    {
      id: 'int-seed-samir-neha',
      fromUserId: 'usr-samir',
      toUserId: 'usr-neha',
      targetItemId: 'pr-neha-1',
      targetItemType: 'prompt',
      targetQuestion: 'My simple Sunday ritual',
      targetSnippet:
        'Walk twenty minutes to the corner darshini for filter coffee in steel tumblers, then spend an hour reading paperback short stories with zero tabs open.',
      kind: 'rose',
      comment:
        'Steel tumbler coffee at 7:30 beats every brunch waitlist in Indiranagar. Which darshini are you loyal to?',
      status: 'pending',
      createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    },
    {
      id: 'int-seed-ananya-samir',
      fromUserId: 'usr-ananya',
      toUserId: 'usr-samir',
      targetItemId: 'ph-samir-1',
      targetItemType: 'photo',
      targetQuestion: 'Photo caption',
      targetSnippet: 'Saturday crate dig in Church Street after the rain',
      kind: 'like',
      comment:
        'Found a scratched RD Burman record in that exact back bin last month. Worth every rupee.',
      status: 'pending',
      createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    },
  ];

  for (const interaction of seededInteractions) {
    await store.createInteraction(interaction);
  }
}
