
import { createDirectus, rest, readItem, readItems } from '@directus/sdk'
import { track } from './analytics.js'

export const client = createDirectus(
  'https://dbs.chromatone.center/'
).with(
  rest()
)

export async function useItems(collection, query) {
  try {
    const items = await client.request(readItems(collection, query))
    return items
  } catch (e) {
    track('Data Load Failed', { what: 'items', collection: String(collection) })
    console.log(e)
  }
}


export async function useItem(collection, key, query) {
  try {
    const item = await client.request(readItem(collection, key, query))
    return item
  } catch (e) {
    track('Data Load Failed', { what: 'item', collection: String(collection) })
    console.log(e)
  }
}