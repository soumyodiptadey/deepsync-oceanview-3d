import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Database, ExternalLink, Layers, Search, Server } from 'lucide-react';
import { fetchDataSchemas } from '../api/client';
import type { DataSchemasPayload, DatasetDefinition } from '../types';

interface CatalogViewProps {
  datasets: DatasetDefinition[];
  activeDatasetId: string;
  onLoadDataset: (datasetId: string) => void;
}

export default function CatalogView({ datasets, activeDatasetId, onLoadDataset }: CatalogViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [showSchemas, setShowSchemas] = useState(false);
  const [schemas, setSchemas] = useState<DataSchemasPayload | null>(null);

  useEffect(() => {
    if (showSchemas && !schemas) {
      fetchDataSchemas()
        .then(setSchemas)
        .catch(() => {});
    }
  }, [showSchemas, schemas]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(datasets.map((d) => d.category)))],
    [datasets]
  );

  const filtered = useMemo(
    () =>
      datasets.filter((d) => {
        const matchesCat = category === 'All' || d.category === category;
        const q = search.trim().toLowerCase();
        const matchesSearch =
          !q ||
          d.title.toLowerCase().includes(q) ||
          d.id.toLowerCase().includes(q) ||
          d.variables.some((v) => v.name.toLowerCase().includes(q) || v.label.toLowerCase().includes(q));
        return matchesCat && matchesSearch;
      }),
    [datasets, category, search]
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 pb-20 md:pb-3">
      <div className="ios-glass flex flex-wrap items-center justify-between gap-3 rounded-[22px] p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-ios-blue/20 text-ios-cyan ring-1 ring-white/15">
            <Database size={18} />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ios-cyan">
              INCOIS ERDDAP Catalog
            </p>
            <h2 className="text-[14px] font-semibold text-white">
              {datasets.length} Installed Ocean Datasets & Schemas
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!showSchemas && (
            <div className="flex items-center gap-2 rounded-full border border-white/12 bg-black/40 px-3.5 py-1.5">
              <Search size={13} className="text-slate-400" />
              <input
                type="text"
                placeholder="Search datasets or variables…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-48 bg-transparent text-[11px] text-white outline-none placeholder:text-slate-500 sm:w-56"
              />
            </div>
          )}
          <button
            onClick={() => setShowSchemas((s) => !s)}
            className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[11px] font-semibold ${
              showSchemas
                ? 'border-ios-blue/50 bg-ios-blue text-white'
                : 'border-white/12 bg-white/[0.06] text-slate-200 hover:bg-white/12'
            }`}
          >
            <Server size={13} /> {showSchemas ? 'Back to Datasets' : 'Zarr / PostGIS Schemas'}
          </button>
        </div>
      </div>

      {!showSchemas ? (
        <>
          <div className="flex flex-wrap gap-1.5 px-1">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-full border px-3 py-1 text-[10px] font-medium ${
                  category === cat
                    ? 'border-ios-blue/50 bg-ios-blue text-white'
                    : 'border-white/10 bg-white/[0.05] text-slate-300 hover:bg-white/10'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((ds) => {
              const isActive = ds.id === activeDatasetId;
              return (
                <div
                  key={ds.id}
                  className={`ios-glass flex flex-col justify-between rounded-[22px] p-4 ${
                    isActive ? 'ring-1 ring-ios-cyan/60' : ''
                  }`}
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-ios-blue/20 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-ios-cyan">
                        {ds.kind} · {ds.category}
                      </span>
                      <span className="font-mono text-[9px] text-slate-400">{ds.institution}</span>
                    </div>
                    <h3 className="text-[13px] font-semibold text-white">{ds.title}</h3>
                    <p className="mt-1 font-mono text-[10px] text-ios-cyan/80">{ds.id}</p>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-4 text-slate-300">
                      {ds.summary ?? ds.title}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1">
                      {ds.variables.slice(0, 6).map((v) => (
                        <span
                          key={v.name}
                          title={`${v.label} (${v.unit})`}
                          className="rounded-full border border-white/10 bg-black/35 px-2 py-0.5 font-mono text-[9px] text-slate-200"
                        >
                          {v.name}
                          {v.unit ? ` · ${v.unit}` : ''}
                        </span>
                      ))}
                      {ds.variables.length > 6 && (
                        <span className="px-1 font-mono text-[9px] text-slate-400">
                          +{ds.variables.length - 6}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <div className="flex min-w-0 items-center gap-1.5 font-mono text-[9px] text-slate-400">
                      <Layers size={11} className="shrink-0 text-ios-cyan" />
                      <span className="truncate">
                        {ds.dimensions.map((dim) => `${dim.name}(${dim.size})`).slice(0, 3).join(' · ')}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {ds.access_url.startsWith('http') && (
                        <a
                          href={ds.access_url.endsWith('.html') ? ds.access_url : `${ds.access_url}.html`}
                          target="_blank"
                          rel="noreferrer"
                          title="Open upstream INCOIS ERDDAP form"
                          className="grid h-7 w-7 place-items-center rounded-full border border-white/12 bg-white/[0.06] text-slate-300 hover:text-white"
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                      {ds.kind === 'grid' && (
                        <button
                          onClick={() => onLoadDataset(ds.id)}
                          className="flex items-center gap-1 whitespace-nowrap rounded-full bg-ios-blue px-3 py-1.5 text-[10px] font-semibold text-white shadow-[0_4px_12px_rgba(10,132,255,0.35)]"
                        >
                          Open 3D <ArrowUpRight size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="ios-glass rounded-[22px] p-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ios-cyan">
              CF-1.10 / Zarr Model Store Schema
            </p>
            <pre className="max-h-[480px] overflow-auto rounded-[16px] bg-black/50 p-3.5 font-mono text-[10px] leading-5 text-slate-200">
              {schemas ? JSON.stringify(schemas.netcdf_metadata, null, 2) : 'Loading schema…'}
            </pre>
          </div>
          <div className="ios-glass rounded-[22px] p-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ios-green">
              PostGIS Observation Platform DDL
            </p>
            <pre className="max-h-[480px] overflow-auto rounded-[16px] bg-black/50 p-3.5 font-mono text-[10px] leading-5 text-slate-200">
              {schemas ? schemas.postgis_sql : 'Loading SQL schema…'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
