import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
} from 'firebase/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rulesPath = resolve(__dirname, '../src/firebase/firestore.rules');
const rules = readFileSync(rulesPath, 'utf8');

const PROJECT_ID = 'seniorhub-rules-test';

/** @type {import('@firebase/rules-unit-testing').RulesTestEnvironment} */
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedBaseData();
});

async function seedBaseData() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'admins/admin1'), {
      email: 'admin@seniorhub.se',
      role: 'admin',
      organizationId: 'spf-tyreso',
    });

    await setDoc(doc(db, 'admins/super1'), {
      email: 'super@seniorhub.se',
      role: 'superadmin',
      organizationId: 'seniorhub',
    });

    await setDoc(doc(db, 'users/user1'), {
      name: 'User One',
      email: 'user1@example.com',
      phone: '0701111111',
      photoUrl: null,
      role: 'user',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await setDoc(doc(db, 'users/user2'), {
      name: 'User Two',
      email: 'user2@example.com',
      phone: '0702222222',
      photoUrl: null,
      role: 'user',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await setDoc(doc(db, 'users/org-tyreso'), {
      name: 'Organizer Tyreso',
      email: 'org@spf-tyreso.se',
      phone: '0703333333',
      photoUrl: null,
      role: 'organizer',
      organizerOrganizationId: 'spf-tyreso',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await setDoc(doc(db, 'users/org-nacka'), {
      name: 'Organizer Nacka',
      email: 'org@spf-nacka.se',
      phone: '0704444444',
      photoUrl: null,
      role: 'organizer',
      organizerOrganizationId: 'spf-nacka',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await setDoc(doc(db, 'organizations/spf-tyreso'), {
      name: 'SPF Tyreso',
      status: 'active',
    });

    await setDoc(doc(db, 'organizations/spf-nacka'), {
      name: 'SPF Nacka',
      status: 'active',
    });

    await setDoc(doc(db, 'organizations/tyreso-kommun'), {
      name: 'Tyresö kommun',
      type: 'municipality',
      status: 'active',
    });

    await setDoc(doc(db, 'admins/municipal1'), {
      email: 'kommun@tyreso.se',
      role: 'municipal',
      organizationId: 'tyreso-kommun',
      municipalityId: 'tyreso-kommun',
    });

    await setDoc(doc(db, 'activities/act-tyreso'), {
      title: 'Fika',
      description: 'Beskrivning',
      date: '2026-08-01',
      time: '10:00',
      location: 'Centrum',
      organizer: 'SPF Tyreso',
      category: 'social',
      organizationId: 'spf-tyreso',
    });

    await setDoc(doc(db, 'activities/act-nacka'), {
      title: 'Dans',
      description: 'Beskrivning',
      date: '2026-08-01',
      time: '11:00',
      location: 'Centrum',
      organizer: 'SPF Nacka',
      category: 'social',
      organizationId: 'spf-nacka',
    });

    await setDoc(doc(db, 'activities/act-tyreso/registrations/user2'), {
      name: 'User Two',
      phone: '0702222222',
      registeredAt: new Date(),
      status: 'registered',
    });

    await setDoc(doc(db, 'activities/act-tyreso/announcements/ann1'), {
      title: 'Info',
      message: 'Meddelande',
      kind: 'manual',
      createdAt: new Date(),
    });
  });
}

function authedDb(uid, token = {}) {
  return testEnv
    .authenticatedContext(uid, {
      email: token.email ?? `${uid}@example.com`,
      email_verified: token.email_verified ?? true,
    })
    .firestore();
}

function registrationRef(db, activityId, registrationId) {
  return doc(db, 'activities', activityId, 'registrations', registrationId);
}

describe('registrations – user', () => {
  it('can read own registration but not someone else\'s', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });
    const user2Db = authedDb('user2', { email: 'user2@example.com' });

    await assertFails(getDoc(registrationRef(user1Db, 'act-tyreso', 'user2')));
    await assertSucceeds(getDoc(registrationRef(user2Db, 'act-tyreso', 'user2')));
  });

  it('cannot create a registration directly from the client', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      setDoc(registrationRef(user1Db, 'act-tyreso', 'user1'), {
        name: 'User One',
        phone: '0701111111',
        registeredAt: new Date(),
        status: 'registered',
      }),
    );
  });

  it('cannot create a registration with another uid as document id', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      setDoc(registrationRef(user1Db, 'act-tyreso', 'user2'), {
        name: 'User One',
        phone: '0701111111',
        registeredAt: new Date(),
        status: 'registered',
      }),
    );
  });

  it('cannot book the same activity twice via client create', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      setDoc(registrationRef(user1Db, 'act-tyreso', 'user1'), {
        name: 'User One',
        phone: '0701111111',
        registeredAt: new Date(),
        status: 'registered',
      }),
    );
  });

  it('can cancel own registration', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'activities/act-tyreso/registrations/user1'), {
        name: 'User One',
        phone: '0701111111',
        registeredAt: new Date(),
        status: 'registered',
      });
    });

    await assertSucceeds(
      updateDoc(registrationRef(user1Db, 'act-tyreso', 'user1'), {
        status: 'cancelled',
        cancelledAt: new Date(),
      }),
    );
  });
});

describe('registrations – organizer queries', () => {
  it('can list registrations for own organization activity', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });
    const registrationsRef = collection(organizerDb, 'activities', 'act-tyreso', 'registrations');

    const snapshot = await assertSucceeds(getDocs(query(registrationsRef, orderBy('registeredAt', 'desc'))));
    assert.equal(snapshot.size, 1);
    assert.equal(snapshot.docs[0].id, 'user2');
  });

  it('cannot list registrations for another organization activity', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });
    const registrationsRef = collection(organizerDb, 'activities', 'act-nacka', 'registrations');

    await assertFails(getDocs(registrationsRef));
  });

  it('cannot create a registration on behalf of another user', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });

    await assertFails(
      setDoc(registrationRef(organizerDb, 'act-tyreso', 'user1'), {
        name: 'User One',
        phone: '0701111111',
        registeredAt: new Date(),
        status: 'registered',
      }),
    );
  });
});

describe('registrations – organizer activity scope', () => {
  it('cannot move an activity to another organization', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });

    await assertFails(
      updateDoc(doc(organizerDb, 'activities', 'act-tyreso'), {
        organizationId: 'spf-nacka',
        title: 'Fika',
      }),
    );
  });
});

describe('organizations – org admin profile', () => {
  it('allows updating allowed profile fields', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertSucceeds(
      updateDoc(doc(adminDb, 'organizations/spf-tyreso'), {
        phone: '0709999999',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies changing type', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertFails(
      updateDoc(doc(adminDb, 'organizations/spf-tyreso'), {
        type: 'municipality',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies setting municipalityId', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertFails(
      updateDoc(doc(adminDb, 'organizations/spf-tyreso'), {
        municipalityId: 'tyreso-kommun',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies arbitrary extra fields', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertFails(
      updateDoc(doc(adminDb, 'organizations/spf-tyreso'), {
        status: 'hacked',
      }),
    );
  });
});

describe('organizations – superadmin tenancy', () => {
  it('allows superadmin to set tenancy fields', async () => {
    const superDb = authedDb('super1', { email: 'super@seniorhub.se' });

    await assertSucceeds(
      updateDoc(doc(superDb, 'organizations/spf-tyreso'), {
        type: 'association',
        municipalityId: 'tyreso-kommun',
      }),
    );
  });
});

describe('admin access', () => {
  it('has full access to registrations', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertSucceeds(getDoc(registrationRef(adminDb, 'act-tyreso', 'user2')));
    await assertSucceeds(
      updateDoc(registrationRef(adminDb, 'act-tyreso', 'user2'), {
        status: 'cancelled',
        cancelledAt: new Date(),
      }),
    );
  });
});

describe('unauthenticated access', () => {
  it('is denied sensitive operations', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    await assertFails(getDoc(registrationRef(anonDb, 'act-tyreso', 'user2')));
    await assertFails(
      setDoc(registrationRef(anonDb, 'act-tyreso', 'anon'), {
        name: 'Anon',
        phone: '0700000000',
        registeredAt: new Date(),
        status: 'registered',
      }),
    );
    await assertFails(getDoc(doc(anonDb, 'organizerApplications', 'app1')));
  });
});

describe('announcements', () => {
  it('is readable for registered participants and organizers', async () => {
    const user2Db = authedDb('user2', { email: 'user2@example.com' });
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });
    const outsiderDb = authedDb('user1', { email: 'user1@example.com' });
    const anonDb = testEnv.unauthenticatedContext().firestore();

    await assertSucceeds(getDoc(doc(user2Db, 'activities', 'act-tyreso', 'announcements', 'ann1')));
    await assertSucceeds(getDoc(doc(organizerDb, 'activities', 'act-tyreso', 'announcements', 'ann1')));
    await assertFails(getDoc(doc(outsiderDb, 'activities', 'act-tyreso', 'announcements', 'ann1')));
    await assertFails(getDoc(doc(anonDb, 'activities', 'act-tyreso', 'announcements', 'ann1')));
  });
});

describe('reminderDeliveries', () => {
  it('cannot be written by clients', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });
    const userDb = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      setDoc(doc(userDb, 'activities', 'act-tyreso', 'reminderDeliveries', 'delivery1'), {
        sentAt: new Date(),
      }),
    );

    await assertFails(
      setDoc(doc(adminDb, 'activities', 'act-tyreso', 'reminderDeliveries', 'delivery1'), {
        sentAt: new Date(),
      }),
    );
  });
});

describe('organizerApplications', () => {
  const baseApplication = {
    name: 'User One',
    email: 'user1@example.com',
    phone: '0701111111',
    organization: 'Forening',
    description: 'Vi vill arrangera fika.',
    applicantUid: 'user1',
    municipalityId: 'tyreso-kommun',
    createdAt: new Date(),
    status: 'Ny',
  };

  it('requires verified email and matching applicantUid', async () => {
    const unverifiedDb = authedDb('user1', {
      email: 'user1@example.com',
      email_verified: false,
    });

    await assertFails(
      setDoc(doc(unverifiedDb, 'organizerApplications', 'app1'), {
        name: 'User One',
        email: 'user1@example.com',
        phone: '0701111111',
        organization: 'Forening',
        description: 'Vi vill arrangera fika.',
        applicantUid: 'user1',
        createdAt: new Date(),
        status: 'Ny',
      }),
    );

    const userDb = authedDb('user1', { email: 'user1@example.com' });

    await assertSucceeds(setDoc(doc(userDb, 'organizerApplications', 'app1'), baseApplication));
  });

  it('denies create without municipalityId', async () => {
    const userDb = authedDb('user1', { email: 'user1@example.com' });
    const { municipalityId: _ignored, ...withoutMunicipality } = baseApplication;
    await assertFails(setDoc(doc(userDb, 'organizerApplications', 'app-no-muni'), withoutMunicipality));
  });

  it('denies create with invalid municipality reference', async () => {
    const userDb = authedDb('user1', { email: 'user1@example.com' });
    await assertFails(
      setDoc(doc(userDb, 'organizerApplications', 'app-bad-muni'), {
        ...baseApplication,
        municipalityId: 'spf-tyreso',
      }),
    );
  });

  it('denies association admin read of applications', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'organizerApplications/app-tyreso'), {
        ...baseApplication,
        municipalityId: 'tyreso-kommun',
      });
    });

    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });
    await assertFails(getDoc(doc(adminDb, 'organizerApplications', 'app-tyreso')));
  });

  it('allows municipal admin read only in own municipality scope', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, 'organizerApplications/app-tyreso'), {
        ...baseApplication,
        municipalityId: 'tyreso-kommun',
      });
      await setDoc(doc(db, 'organizerApplications/app-nacka'), {
        ...baseApplication,
        municipalityId: 'nacka-kommun',
      });
    });

    const municipalDb = authedDb('municipal1', { email: 'kommun@tyreso.se' });
    await assertSucceeds(getDoc(doc(municipalDb, 'organizerApplications', 'app-tyreso')));
    await assertFails(getDoc(doc(municipalDb, 'organizerApplications', 'app-nacka')));
  });

  it('allows superadmin read of legacy application without municipalityId', async () => {
    const { municipalityId: _ignored, ...legacyApplication } = baseApplication;
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'organizerApplications/app-legacy'), legacyApplication);
    });

    const superDb = authedDb('super1', { email: 'super@seniorhub.se' });
    await assertSucceeds(getDoc(doc(superDb, 'organizerApplications', 'app-legacy')));
  });

  it('denies municipal admin read of legacy application without municipalityId', async () => {
    const { municipalityId: _ignoredLegacy, ...legacyApplication } = baseApplication;
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'organizerApplications/app-legacy2'), legacyApplication);
    });

    const municipalDb = authedDb('municipal1', { email: 'kommun@tyreso.se' });
    await assertFails(getDoc(doc(municipalDb, 'organizerApplications', 'app-legacy2')));
  });
});

describe('security hardening', () => {
  it('denies a user from updating another user registration', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      updateDoc(registrationRef(user1Db, 'act-tyreso', 'user2'), {
        status: 'cancelled',
        cancelledAt: new Date(),
      }),
    );
  });

  it('denies a user from changing registration name or phone', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'activities/act-tyreso/registrations/user1'), {
        name: 'User One',
        phone: '0701111111',
        registeredAt: new Date(),
        status: 'registered',
      });
    });

    await assertFails(
      updateDoc(registrationRef(user1Db, 'act-tyreso', 'user1'), {
        name: 'Changed Name',
      }),
    );
  });

  it('denies a user from deleting their registration document', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'activities/act-tyreso/registrations/user1'), {
        name: 'User One',
        phone: '0701111111',
        registeredAt: new Date(),
        status: 'registered',
      });
    });

    await assertFails(deleteDoc(registrationRef(user1Db, 'act-tyreso', 'user1')));
  });

  it('denies a regular user from creating an admin document', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      setDoc(doc(user1Db, 'admins', 'user1'), {
        organizationId: 'seniorhub',
        role: 'admin',
        email: 'user1@example.com',
      }),
    );
  });

  it('allows a user to read their own profile', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertSucceeds(getDoc(doc(user1Db, 'users', 'user1')));
  });

  it('denies a user from reading another user profile', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(getDoc(doc(user1Db, 'users', 'user2')));
  });

  it('denies an organizer from changing activity organizationId', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });

    await assertFails(
      updateDoc(doc(organizerDb, 'activities', 'act-tyreso'), {
        organizationId: 'spf-nacka',
      }),
    );
  });
});

describe('users – owner-only read', () => {
  it('denies an organization admin from reading another user profile', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertFails(getDoc(doc(adminDb, 'users', 'user2')));
  });

  it('denies an organization admin from reading an organizer in another organization', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertFails(getDoc(doc(adminDb, 'users', 'org-nacka')));
  });

  it('allows an organization admin to read their own users profile when it exists', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users/admin1'), {
        name: 'Admin One',
        email: 'admin@seniorhub.se',
        phone: '0705555555',
        photoUrl: null,
        role: 'user',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertSucceeds(getDoc(doc(adminDb, 'users', 'admin1')));
  });

  it('denies a superadmin from reading another user profile via client SDK', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'admins/super1'), {
        email: 'super@seniorhub.se',
        role: 'superadmin',
        organizationId: 'seniorhub',
      });
    });

    const superDb = authedDb('super1', { email: 'super@seniorhub.se' });

    await assertFails(getDoc(doc(superDb, 'users', 'user2')));
  });

  it('denies a superadmin from deleting another user profile via client SDK', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'admins/super1'), {
        email: 'super@seniorhub.se',
        role: 'superadmin',
        organizationId: 'seniorhub',
      });
    });

    const superDb = authedDb('super1', { email: 'super@seniorhub.se' });

    await assertFails(deleteDoc(doc(superDb, 'users', 'user2')));
  });
});

describe('users/{uid}/notifications – owner-only read', () => {
  async function seedUserNotifications() {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();

      await setDoc(doc(db, 'users/user1/notifications/inbox1'), {
        icon: 'bell',
        title: 'Hej',
        description: 'Meddelande',
        type: 'activity_update',
        read: false,
        createdAt: new Date(),
      });

      await setDoc(doc(db, 'users/user2/notifications/inbox1'), {
        icon: 'bell',
        title: 'Hej',
        description: 'Meddelande',
        type: 'activity_update',
        read: false,
        createdAt: new Date(),
      });
    });
  }

  it('allows a user to read their own inbox notifications', async () => {
    await seedUserNotifications();

    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertSucceeds(getDoc(doc(user1Db, 'users', 'user1', 'notifications', 'inbox1')));
  });

  it('denies an organization admin from reading another user inbox notifications', async () => {
    await seedUserNotifications();

    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertFails(getDoc(doc(adminDb, 'users', 'user2', 'notifications', 'inbox1')));
  });
});

describe('users – owner-only update', () => {
  it('allows a user to update their own profile fields', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertSucceeds(
      updateDoc(doc(user1Db, 'users', 'user1'), {
        name: 'User One Updated',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies a user from updating another user profile', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      updateDoc(doc(user1Db, 'users', 'user2'), {
        name: 'Hacked',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies an organization admin from updating another user PII', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertFails(
      updateDoc(doc(adminDb, 'users', 'user2'), {
        name: 'Admin Changed Name',
        phone: '0709999999',
        email: 'hacked@example.com',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies an organization admin from changing another user role or organizerOrganizationId', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });

    await assertFails(
      updateDoc(doc(adminDb, 'users', 'user2'), {
        role: 'organizer',
        organizerOrganizationId: 'spf-tyreso',
        updatedAt: new Date(),
      }),
    );
  });

  it('allows a user to update their own phoneNormalized', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertSucceeds(
      updateDoc(doc(user1Db, 'users', 'user1'), {
        phone: '0701111111',
        phoneNormalized: '0701111111',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies a user from changing role while updating phoneNormalized', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      updateDoc(doc(user1Db, 'users', 'user1'), {
        phoneNormalized: '0701111111',
        role: 'organizer',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies a user from changing organizerOrganizationId while updating phoneNormalized', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });

    await assertFails(
      updateDoc(doc(organizerDb, 'users', 'org-tyreso'), {
        phoneNormalized: '0703333333',
        organizerOrganizationId: 'spf-nacka',
        updatedAt: new Date(),
      }),
    );
  });
});

describe('legal consent', () => {
  const LEGAL_TERMS_VERSION = '2026-09-29';

  function userCreateWithConsent(email, overrides = {}) {
    return {
      name: 'New User',
      email,
      phone: '',
      photoUrl: null,
      role: 'user',
      termsAccepted: true,
      termsAcceptedAt: new Date(),
      termsAcceptedVersion: LEGAL_TERMS_VERSION,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    };
  }

  it('denies creating a user profile without legal consent', async () => {
    const newUserDb = authedDb('new-user', { email: 'new@example.com' });

    await assertFails(
      setDoc(doc(newUserDb, 'users', 'new-user'), {
        name: 'New User',
        email: 'new@example.com',
        phone: '',
        photoUrl: null,
        role: 'user',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );
  });

  it('allows creating a user profile with valid legal consent', async () => {
    const newUserDb = authedDb('new-user-consented', { email: 'newconsented@example.com' });

    await assertSucceeds(
      setDoc(
        doc(newUserDb, 'users', 'new-user-consented'),
        userCreateWithConsent('newconsented@example.com'),
      ),
    );
  });

  it('denies creating a user profile with outdated legal consent version', async () => {
    const newUserDb = authedDb('new-user-old', { email: 'newold@example.com' });

    await assertFails(
      setDoc(
        doc(newUserDb, 'users', 'new-user-old'),
        userCreateWithConsent('newold@example.com', {
          termsAcceptedVersion: '2020-01-01',
        }),
      ),
    );
  });

  it('allows existing users without consent fields to update profile', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertSucceeds(
      updateDoc(doc(user1Db, 'users', 'user1'), {
        name: 'User One Updated',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies removing legal consent on update', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(
        doc(context.firestore(), 'users/user-consented'),
        userCreateWithConsent('consented@example.com'),
      );
    });

    const userDb = authedDb('user-consented', { email: 'consented@example.com' });

    await assertFails(
      updateDoc(doc(userDb, 'users', 'user-consented'), {
        termsAccepted: false,
        updatedAt: new Date(),
      }),
    );
  });
});

describe('phone index', () => {
  it('allows a signed-in user to read an unclaimed phone index slot', async () => {
    const userDb = authedDb('phone-read-user', { email: 'phoneread@example.com' });

    await assertSucceeds(getDoc(doc(userDb, 'phoneIndex', '0701234567')));
  });

  it('denies reading a phone number claimed by another user', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'phoneIndex/0707777777'), {
        uid: 'existing-user',
        createdAt: new Date(),
      });
    });

    const userDb = authedDb('phone-read-user', { email: 'phoneread@example.com' });

    await assertFails(getDoc(doc(userDb, 'phoneIndex', '0707777777')));
  });

  it('allows a signed-in user to claim an unused phone number', async () => {
    const userDb = authedDb('phone-user', { email: 'phone@example.com' });

    await assertSucceeds(
      setDoc(doc(userDb, 'phoneIndex', '0701234567'), {
        uid: 'phone-user',
        createdAt: new Date(),
      }),
    );
  });

  it('denies claiming a phone number for another uid', async () => {
    const userDb = authedDb('phone-user', { email: 'phone@example.com' });

    await assertFails(
      setDoc(doc(userDb, 'phoneIndex', '0709999999'), {
        uid: 'other-user',
        createdAt: new Date(),
      }),
    );
  });

  it('denies duplicate phone index entries', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'phoneIndex/0708888888'), {
        uid: 'existing-user',
        createdAt: new Date(),
      });
    });

    const userDb = authedDb('new-phone-user', { email: 'newphone@example.com' });

    await assertFails(
      setDoc(doc(userDb, 'phoneIndex', '0708888888'), {
        uid: 'new-phone-user',
        createdAt: new Date(),
      }),
    );
  });
});

/**
 * Mirrors the existing-user phone sync transaction in save-user-profile.ts for rules testing.
 */
async function changePhoneWithIndexTransaction(db, userId, previousNormalized, nextNormalized, profileUpdate) {
  await runTransaction(db, async (transaction) => {
    const userRef = doc(db, 'users', userId);
    await transaction.get(userRef);

    const nextIndexRef = doc(db, 'phoneIndex', nextNormalized);
    const nextIndexSnapshot = await transaction.get(nextIndexRef);

    if (previousNormalized && previousNormalized !== nextNormalized) {
      const previousIndexRef = doc(db, 'phoneIndex', previousNormalized);
      const previousIndexSnapshot = await transaction.get(previousIndexRef);
      if (
        previousIndexSnapshot.exists() &&
        previousIndexSnapshot.data()?.uid === userId
      ) {
        transaction.delete(previousIndexRef);
      }
    }

    if (!nextIndexSnapshot.exists()) {
      transaction.set(nextIndexRef, {
        uid: userId,
        createdAt: new Date(),
      });
    }

    transaction.update(userRef, {
      ...profileUpdate,
      phoneNormalized: nextNormalized,
    });
  });
}

describe('phone index – profile phone change transaction', () => {
  it('allows swapping to a new number with delete old index, create new, and update user', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'phoneIndex/0701111111'), {
        uid: 'user1',
        createdAt: new Date(),
      });
    });

    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertSucceeds(
      changePhoneWithIndexTransaction(user1Db, 'user1', '0701111111', '0705555555', {
        phone: '0705555555',
        name: 'User One',
        email: 'user1@example.com',
        updatedAt: new Date(),
      }),
    );

    const newIndexSnapshot = await getDoc(doc(user1Db, 'phoneIndex', '0705555555'));
    assert.equal(newIndexSnapshot.exists(), true);
    assert.equal(newIndexSnapshot.data()?.uid, 'user1');

    const oldIndexSnapshot = await getDoc(doc(user1Db, 'phoneIndex', '0701111111'));
    assert.equal(oldIndexSnapshot.exists(), false);

    const userSnapshot = await getDoc(doc(user1Db, 'users', 'user1'));
    assert.equal(userSnapshot.data()?.phoneNormalized, '0705555555');
  });

  it('denies taking a phone index slot already owned by another user', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'phoneIndex/0705555555'), {
        uid: 'user2',
        createdAt: new Date(),
      });
    });

    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      changePhoneWithIndexTransaction(user1Db, 'user1', '0701111111', '0705555555', {
        phone: '0705555555',
        name: 'User One',
        email: 'user1@example.com',
        updatedAt: new Date(),
      }),
    );

    const ownerDb = authedDb('user2', { email: 'user2@example.com' });
    const indexSnapshot = await getDoc(doc(ownerDb, 'phoneIndex', '0705555555'));
    assert.equal(indexSnapshot.data()?.uid, 'user2');
  });

  it('denies changing role in the same transaction as phoneNormalized update', async () => {
    const user1Db = authedDb('user1', { email: 'user1@example.com' });

    await assertFails(
      changePhoneWithIndexTransaction(user1Db, 'user1', '0701111111', '0705555555', {
        phone: '0705555555',
        name: 'User One',
        email: 'user1@example.com',
        role: 'organizer',
        updatedAt: new Date(),
      }),
    );
  });

  it('denies changing organizerOrganizationId in the same transaction as phoneNormalized update', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });

    await assertFails(
      changePhoneWithIndexTransaction(organizerDb, 'org-tyreso', '0703333333', '0706666666', {
        phone: '0706666666',
        name: 'Organizer Tyreso',
        email: 'org@spf-tyreso.se',
        organizerOrganizationId: 'spf-nacka',
        updatedAt: new Date(),
      }),
    );
  });
});

describe('geocoding server collections', () => {
  it('denies clients from reading system geocoding config', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });
    await assertFails(getDoc(doc(organizerDb, 'system', 'geocoding')));
  });

  it('denies clients from writing system geocoding config', async () => {
    const adminDb = authedDb('admin1', { email: 'admin@seniorhub.se' });
    await assertFails(
      setDoc(doc(adminDb, 'system', 'geocoding'), {
        cacheVersion: 2,
        baseUrl: 'https://nominatim.openstreetmap.org/search',
      }),
    );
  });

  it('denies clients from reading geocode cache documents', async () => {
    const userDb = authedDb('user1', { email: 'user1@example.com' });
    await assertFails(getDoc(doc(userDb, 'geocodeCache', 'abc123')));
  });

  it('denies clients from writing geocode cache documents', async () => {
    const organizerDb = authedDb('org-tyreso', { email: 'org@spf-tyreso.se' });
    await assertFails(
      setDoc(doc(organizerDb, 'geocodeCache', 'abc123'), {
        hits: [],
        cachedAtMs: Date.now(),
      }),
    );
  });
});
