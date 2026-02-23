import TopNavBar from "@/components/layout/TopNavBar";
import LeftPanel from "@/components/layout/LeftPanel";
import RightPanel from "@/components/layout/RightPanel";
import { DocumentProvider } from "@/contexts/DocumentContext";
import { EditorProvider } from "@/contexts/EditorContext";

export default function Home() {
    return (
        <DocumentProvider>
            <EditorProvider>
                <div className="h-screen w-screen flex flex-col overflow-hidden bg-background-primary">
                    {/* Top Navigation Bar */}
                    <TopNavBar />

                    {/* Main Content Area - Split Panel */}
                    <div className="flex-1 flex overflow-hidden">
                        {/* Left Panel - Document Viewer */}
                        <LeftPanel />

                        {/* Right Panel - Agent Chat Interface */}
                        <RightPanel />
                    </div>
                </div>
            </EditorProvider>
        </DocumentProvider>
    );
}
