import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface SourceInformationProps {
    sources?: string[] | any[];
    className?: string;
}

export const SourceInformation = ({ sources, className }: SourceInformationProps) => {
    const [isExpanded, setIsExpanded] = useState(false);

    // Skip rendering if sources is null, undefined, or empty array
    if (!sources || (Array.isArray(sources) && sources.length === 0)) {
        return null;
    }

    // Process sources to make them more readable
    const processedSources = React.useMemo(() => {
        if (!Array.isArray(sources)) {
            return [String(sources)];
        }

        return sources.map((source) => {
            // If source is an object (not a string), display its properties
            if (typeof source === 'object' && source !== null) {
                // Try to display name and snippet if present
                if (source.name || source.snippet) {
                    return (
                        <span>
                            {source.name && <b>{source.name}</b>}
                            {source.snippet && <span>: {source.snippet}</span>}
                        </span>
                    );
                }
                // Fallback: show JSON
                return <span>{JSON.stringify(source)}</span>;
            }
            // Handle Document objects in the format from your paste.txt
            if (typeof source === 'string' && source.includes('Document(page_content=')) {
                // Extract the actual content from the Document object string
                try {
                    // Use a more greedy regex to capture all content
                    const contentMatch = source.match(/page_content='([\s\S]+?)(?:',\s*Document|'$)/);
                    if (contentMatch && contentMatch[1]) {
                        // Format the content by replacing newlines and trimming
                        let content = contentMatch[1];
                        content = content.replace(/\\n/g, ' ').trim();
                        return content;
                    }
                } catch (e) {
                    console.error("Error processing source:", e);
                }
            }

            return String(source);
        }).filter(source => source && (typeof source === 'string' ? source.trim() : true));
    }, [sources]);

    // Skip rendering if no valid sources after processing
    if (processedSources.length === 0) {
        return null;
    }

    return (
        <div className={cn("mt-3 pt-2 border-t border-gray-200 dark:border-gray-700", className)}>
            <Button
                variant="ghost"
                size="sm"
                className="flex items-center justify-between w-full p-0 h-6 text-xs font-semibold text-gray-500"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <span>Sources ({processedSources.length})</span>
                {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </Button>

            {isExpanded && (
                <div className="mt-2 bg-gray-50 dark:bg-gray-800 rounded-md p-2">
                    <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-2 overflow-y-auto max-h-40">
                        {processedSources.map((source, idx) => (
                            <li key={idx} className="flex items-start">
                                <span className="inline-block w-4 flex-shrink-0">{idx + 1}.</span>
                                <span className="flex-1 whitespace-pre-wrap">{source}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};