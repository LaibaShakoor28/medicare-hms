import { useEffect, useState } from 'react'
import { useFetch } from './useFetch'

/**
 * Paginated + searchable + filterable list.
 *   const list = usePagedList(api.patients.list, { gender: '' })
 *   list.rows, list.count, list.page, list.setPage, list.search, list.setSearch,
 *   list.filters, list.setFilter('gender', 'F'), list.loading, list.error, list.reload
 */
export function usePagedList(fetcher, initialFilters = {}, extraParams = {}, pageSize = 10, initialSearch = '') {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState(initialSearch)
  const [filters, setFilters] = useState(initialFilters)

  const params = { ...filters, ...extraParams, search, page, page_size: pageSize }
  const { data, loading, error, reload } = useFetch(() => fetcher(params), [JSON.stringify(params)])

  // Go back to page 1 whenever the search text or a filter changes.
  useEffect(() => { setPage(1) }, [search, JSON.stringify(filters)])

  return {
    rows: data?.results || [],
    count: data?.count || 0,
    page, setPage, pageSize,
    search, setSearch,
    filters,
    setFilter: (key, value) => setFilters((f) => ({ ...f, [key]: value })),
    loading, error, reload,
  }
}
