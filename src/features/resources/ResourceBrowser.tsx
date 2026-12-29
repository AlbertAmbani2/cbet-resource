import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, Loader, AlertTriangle, ChevronLeft, ChevronRight, BookOpen, X } from 'lucide-react'
import './ResourceBrowser.css'
import ResourceCard from './ResourceCard'
import { API_ENDPOINTS, DEPARTMENTS, RESOURCE_TYPES } from '@shared/constants'
import type { Resource, TrainerDepartment, ResourceType } from '@shared/types'
import { api } from '../../lib/api'

interface ResourcesResponse {
  data: Resource[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

export default function ResourceBrowser() {
  const [searchParams, setSearchParams] = useSearchParams()

  const [page, setPage] = useState(() => parseInt(searchParams.get('page') || '1'))
  const [department, setDepartment] = useState<TrainerDepartment | ''>(() => (searchParams.get('department') as TrainerDepartment) || '')
  const [resourceType, setResourceType] = useState<ResourceType | ''>(() => (searchParams.get('type') as ResourceType) || '')
  const [search, setSearch] = useState(() => searchParams.get('search') || '')
  const [debouncedSearch, setDebouncedSearch] = useState(search)

  const [resources, setResources] = useState<Resource[]>([])
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, pages: 1 })
  const [hasLoaded, setHasLoaded] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const params = new URLSearchParams()
    if (page > 1) params.set('page', page.toString())
    if (department) params.set('department', department)
    if (resourceType) params.set('type', resourceType)
    if (search) params.set('search', search)
    setSearchParams(params, { replace: true })
  }, [page, department, resourceType, search, setSearchParams])

  const fetchResources = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const params: Record<string, string> = {
        page: page.toString(),
        limit: '12',
      }
      if (department) params.department = department
      if (resourceType) params.resourceType = resourceType
      if (debouncedSearch) params.search = debouncedSearch

      const data = await api.get<ResourcesResponse>(API_ENDPOINTS.RESOURCES, params)
      setResources(data.data)
      setPagination(data.pagination)
      setHasLoaded(true)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load resources'
      setError(message)
      console.error('[ResourceBrowser] Fetch error:', err)
    } finally {
      setIsLoading(false)
    }
  }, [page, department, resourceType, debouncedSearch])

  useEffect(() => {
    void fetchResources()
  }, [fetchResources])

  const handleClearFilters = useCallback(() => {
    setDepartment('')
    setResourceType('')
    setSearch('')
    setPage(1)
  }, [])

  const handleDepartmentChip = useCallback((dept: TrainerDepartment | '') => {
    setDepartment(dept)
    setPage(1)
  }, [])

  const hasActiveFilters = useMemo(
    () => Boolean(department || resourceType || search),
    [department, resourceType, search]
  )

  return (
    <section id="resources" className="resource-browser">
      <div className="container">
        <div className="browser-header">
          <div className="browser-title-row">
            <h2 className="browser-heading">Browse TVET Resources</h2>
            {hasLoaded && (
              <span className="resource-count-pill">
                {pagination.total} resource{pagination.total === 1 ? '' : 's'}
              </span>
            )}
          </div>
        </div>

        <div className="browser-controls">
          <div className="search-bar">
            <Search size={20} aria-hidden="true" />
            <label htmlFor="resource-search" className="sr-only">Search resources</label>
            <input
              id="resource-search"
              type="search"
              placeholder="Search lesson plans, notes, units, or topics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="search-input"
            />
            {search && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="department-chips" role="group" aria-label="Filter by department">
            <button
              type="button"
              className={`dept-chip ${!department ? 'active' : ''}`}
              aria-pressed={!department}
              onClick={() => handleDepartmentChip('')}
            >
              All
            </button>
            {DEPARTMENTS.map(dept => (
              <button
                key={dept}
                type="button"
                className={`dept-chip ${department === dept ? 'active' : ''}`}
                aria-pressed={department === dept}
                onClick={() => handleDepartmentChip(department === dept ? '' : dept)}
              >
                {dept}
              </button>
            ))}
          </div>

          <div className="filters-row">
            <div className="filter-group">
              <label htmlFor="resource-type-filter">Resource type</label>
              <select
                id="resource-type-filter"
                value={resourceType}
                onChange={(e) => {
                  setResourceType((e.target.value as ResourceType) || '')
                  setPage(1)
                }}
                className="filter-select"
              >
                <option value="">All types</option>
                {RESOURCE_TYPES.map(type => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="clear-filters-btn"
                onClick={handleClearFilters}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {isLoading && (
          <div className="loading-state">
            <Loader size={32} className="animate-spin" />
            <p>Loading resources...</p>
          </div>
        )}

        {error && (
          <div className="error-state">
            <AlertTriangle size={20} />
            <p>{error}</p>
            <button type="button" onClick={() => void fetchResources()}>Try Again</button>
          </div>
        )}

        {!isLoading && !error && resources.length > 0 ? (
          <>
            <div className="resources-grid">
              {resources.map(resource => (
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                />
              ))}
            </div>

            {(pagination?.pages || 0) > 1 && (
              <div className="pagination">
                <button
                  type="button"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>
                <span>Page {page} of {pagination?.pages || 1}</span>
                <button
                  type="button"
                  onClick={() => setPage(p => Math.min(pagination?.pages || 1, p + 1))}
                  disabled={page === (pagination?.pages || 1)}
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        ) : !isLoading && !error && (
          <div className="empty-state">
            <div className="empty-icon">
              <BookOpen size={48} />
            </div>
            <h3>No Resources Found</h3>
            <p>Try a different search term or clear your filters to see more materials.</p>
            {hasActiveFilters && (
              <button type="button" className="btn-reset" onClick={handleClearFilters}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
