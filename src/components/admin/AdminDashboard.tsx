"use client";

import { useState, useEffect } from "react";
import type { GameResult } from "@/lib/types";
import { downloadCsv } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, ArrowUpDown } from "lucide-react";

type SortKey = "name" | "surname" | "score" | "timestamp";
type SortDirection = "asc" | "desc";

export default function AdminDashboard() {
  const [results, setResults] = useState<GameResult[]>([]);
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: SortDirection } | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const storedResults = localStorage.getItem("calidad_match_results");
    if (storedResults) {
      setResults(JSON.parse(storedResults));
    }
  }, []);

  const sortedResults = [...results].sort((a, b) => {
    if (!sortConfig) {
      return b.score - a.score; // Default sort by score desc
    }
    if (a[sortConfig.key] < b[sortConfig.key]) {
      return sortConfig.direction === 'asc' ? -1 : 1;
    }
    if (a[sortConfig.key] > b[sortConfig.key]) {
      return sortConfig.direction === 'asc' ? 1 : -1;
    }
    return 0;
  });

  const requestSort = (key: SortKey) => {
    let direction: SortDirection = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleDownload = () => {
    if (results.length === 0) return;
    const dataToExport = sortedResults.map(r => ({
      nombre: r.name,
      apellido: r.surname,
      calificacion: r.score,
      fecha: new Date(r.timestamp).toLocaleDateString("es-ES"),
      hora: new Date(r.timestamp).toLocaleTimeString("es-ES"),
    }));
    downloadCsv(dataToExport, "resultados_calidad_match.csv");
  };

  const getSortIcon = (key: SortKey) => {
    if (!sortConfig || sortConfig.key !== key) {
        return <ArrowUpDown className="ml-2 h-4 w-4 opacity-30" />;
    }
    return sortConfig.direction === 'asc' ? '🔼' : '🔽';
  }


  if (!isMounted) {
    return <div className="flex justify-center items-center h-full"><p>Cargando resultados...</p></div>;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
            <CardTitle className="text-2xl font-headline">Panel de Administración</CardTitle>
            <CardDescription>Resultados de los participantes.</CardDescription>
        </div>
        <Button onClick={handleDownload} disabled={results.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Descargar Excel (CSV)
        </Button>
      </CardHeader>
      <CardContent>
        <div className="border rounded-lg">
            <Table>
            <TableHeader>
                <TableRow>
                    <TableHead className="cursor-pointer" onClick={() => requestSort('name')}>
                        <div className="flex items-center">Nombre {getSortIcon('name')}</div>
                    </TableHead>
                    <TableHead className="cursor-pointer" onClick={() => requestSort('surname')}>
                        <div className="flex items-center">Apellido {getSortIcon('surname')}</div>
                    </TableHead>
                    <TableHead className="cursor-pointer text-right" onClick={() => requestSort('score')}>
                        <div className="flex items-center justify-end">Calificación {getSortIcon('score')}</div>
                    </TableHead>
                    <TableHead className="cursor-pointer text-right" onClick={() => requestSort('timestamp')}>
                        <div className="flex items-center justify-end">Fecha y Hora {getSortIcon('timestamp')}</div>
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {sortedResults.length > 0 ? (
                sortedResults.map((result, index) => (
                    <TableRow key={index}>
                    <TableCell className="font-medium">{result.name}</TableCell>
                    <TableCell>{result.surname}</TableCell>
                    <TableCell className="text-right font-bold text-primary">{result.score}</TableCell>
                    <TableCell className="text-right">{new Date(result.timestamp).toLocaleString("es-ES")}</TableCell>
                    </TableRow>
                ))
                ) : (
                <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center">
                    No hay resultados para mostrar.
                    </TableCell>
                </TableRow>
                )}
            </TableBody>
            </Table>
        </div>
      </CardContent>
    </Card>
  );
}
