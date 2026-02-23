"use client";

import React, { createContext, useContext, useState, ReactNode } from 'react';

interface LatexProject {
    id: string;
    name: string;
    files: string[];
    activeFile: string;
}

interface DocumentContextType {
    projects: LatexProject[];
    activeProjectId: string | null;
    addProject: (project: LatexProject) => void;
    removeProject: (id: string) => void;
    setActiveProject: (id: string) => void;
    createNewProject: () => void;
}

const DocumentContext = createContext<DocumentContextType | undefined>(undefined);

export function DocumentProvider({ children }: { children: ReactNode }) {
    const [projects, setProjects] = useState<LatexProject[]>([
        { id: '1', name: 'My Document', files: ['main.tex'], activeFile: 'main.tex' },
    ]);
    const [activeProjectId, setActiveProjectId] = useState<string | null>('1');

    const addProject = (project: LatexProject) => {
        setProjects(prev => [...prev, project]);
        setActiveProjectId(project.id);
    };

    const removeProject = (id: string) => {
        setProjects(prev => {
            const filtered = prev.filter(p => p.id !== id);
            if (activeProjectId === id && filtered.length > 0) {
                setActiveProjectId(filtered[0].id);
            }
            return filtered;
        });
    };

    const setActiveProject = (id: string) => {
        setActiveProjectId(id);
    };

    const createNewProject = () => {
        const newId = `proj-${Date.now()}`;
        const newProject: LatexProject = {
            id: newId,
            name: 'Untitled Document',
            files: ['main.tex'],
            activeFile: 'main.tex',
        };
        addProject(newProject);
    };

    return (
        <DocumentContext.Provider value={{
            projects,
            activeProjectId,
            addProject,
            removeProject,
            setActiveProject,
            createNewProject,
        }}>
            {children}
        </DocumentContext.Provider>
    );
}

export function useDocuments() {
    const context = useContext(DocumentContext);
    if (!context) {
        throw new Error('useDocuments must be used within DocumentProvider');
    }
    return context;
}
