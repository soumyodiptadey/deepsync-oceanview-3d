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
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
      <div className="ocean-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
            <Database size={18} />
          </span>
          <div>
            <p className="text-[9px] font-bold tracking-[0.2em] text-cyan-400">
              INCOIS ERDDAP DATA CATALOG
            </p>
            <h2 className="text-[14px] font-semibold text-white">
              {datasets.length} Installed Ocean Datasets & Production Schemas
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-sky-900/60 bg-abyss-950/75 px-3 py-1.5">
            <Search size={13} className="text-slate-500" />
            <input
              type="text"
              placeholder="Search datasets or variables…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-52 bg-transparent text-[11px] text-slate-100 outline-none placeholder:text-slate-600"
            />
          </div>
          <button
            onClick={() => setShowSchemas((s) => !s)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-medium ${
              showSchemas
                ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200'
                : 'border-sky-900/60 bg-abyss-950/60 text-slate-300 hover:text-white'
            }`}
          >
            <Server size={13} /> {showSchemas ? 'Dataset Grid' : 'Zarr / PostGIS Schemas'}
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
                className={`rounded-lg border px-2.5 py-1 text-[10px] font-medium ${
                  category === cat
                    ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200'
                    : 'border-sky-900/40 bg-abyss-950/40 text-slate-400 hover:text-slate-200'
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
                  className={`ocean-panel flex flex-col justify-between rounded-2xl p-4 ${
                    isActive ? 'ring-1 ring-cyan-400/40' : ''
                  }`}
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="rounded-md border border-cyan-400/20 bg-cyan-400/10 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-cyan-300">
                        {ds.kind} · {ds.category}
                      </span>
                      <span className="font-mono text-[9px] text-slate-500">{ds.institution}</span>
                    </div>
                    <h3 className="text-[13px] font-semibold text-white">{ds.title}</h3>
                    <p className="mt-1 font-mono text-[10px] text-sky-400/80">{ds.id}</p>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-4 text-slate-400">
                      {ds.summary ?? ds.title}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1">
                      {ds.variables.slice(0, 6).map((v) => (
                        <span
                          key={v.name}
                          title={`${v.label} (${v.unit})`}
                          className="rounded-md border border-sky-900/50 bg-slate-950/60 px-1.5 py-0.5 font-mono text-[9px] text-slate-300"
                        >
                          {v.name}
                          {v.unit ? ` · ${v.unit}` : ''}
                        </span>
                      ))}
                      {ds.variables.length > 6 && (
                        <span className="px-1 font-mono text-[9px] text-slate-500">
                          +{ds.variables.length - 6}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-sky-900/30 pt-3">
                    <div className="flex items-center gap-1.5 font-mono text-[9px] text-slate-500">
                      <Layers size={11} className="text-sky-400" />
                      {ds.dimensions.map((dim) => `${dim.name}(${dim.size})`).slice(0, 3).join(' · ')}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {ds.access_url.startsWith('http') && (
                        <a
                          href={`${ds.access_url}.html`}
                          target="_blank"
                          rel="noreferrer"
                          title="Open upstream INCOIS ERDDAP form"
                          className="grid h-7 w-7 place-items-center rounded-lg border border-sky-900/50 text-slate-400 hover:text-cyan-300"
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                      {ds.kind === 'grid' && (
                        <button
                          onClick={() => onLoadDataset(ds.id)}
                          className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-sky-400 to-cyan-500 px-2.5 py-1.5 text-[10px] font-semibold text-white shadow-md shadow-sky-500/20"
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
          <div className="ocean-panel rounded-2xl p-4">
            <p className="mb-2 text-[10px] font-bold tracking-[0.16em] text-cyan-400">
              CF-1.10 / ZARR MODEL STORE SCHEMA
            </p>
            <pre className="max-h-[480px] overflow-auto rounded-xl bg-abyss-950/80 p-3 font-mono text-[10px] leading-5 text-slate-300">
              {schemas ? JSON.stringify(schemas.netcdf_metadata, null, 2) : 'Loading schema…'}
            </pre>
          </div>
          <div className="ocean-panel rounded-2xl p-4">
            <p className="mb-2 text-[10px] font-bold tracking-[0.16em] text-emerald-400">
              POSTGIS OBSERVATION PLATFORM DDL
            </p>
            <pre className="max-h-[480px] overflow-auto rounded-xl bg-abyss-950/80 p-3 font-mono text-[10px] leading-5 text-slate-300">
              {schemas ? schemas.postgis_sql : 'Loading SQL schema…'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
