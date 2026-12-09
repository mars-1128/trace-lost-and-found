export function isValidDocId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)
}

export function serializeDoc(docSnap, extra = {}) {
  const data = docSnap.data() || {}
  return {
    ...data,
    ...extra,
    id: docSnap.id,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || null,
  }
}

export async function fetchDualRoleDocs(
  db,
  collectionName,
  fieldA,
  fieldB,
  uid,
  limit = 30
) {
  const [snapA, snapB] = await Promise.all([
    db.collection(collectionName).where(fieldA, '==', uid).limit(limit).get(),
    db.collection(collectionName).where(fieldB, '==', uid).limit(limit).get(),
  ])

  const merged = new Map()
  for (const doc of [...snapA.docs, ...snapB.docs]) {
    merged.set(doc.id, serializeDoc(doc))
  }
  return Array.from(merged.values())
}

export function sortDescByDateField(items, field = 'createdAt') {
  return items.sort((a, b) => (b[field] || '').localeCompare(a[field] || ''))
}
