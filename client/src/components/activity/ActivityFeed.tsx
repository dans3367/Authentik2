/**
 * ActivityFeed Component
 * 
 * Displays a timeline of activity logs with user information, timestamps, and change details.
 */

import React, { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale/es";
import { useEntityActivityLogs } from "@/hooks/useActivityLogs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
    Plus,
    Pencil,
    Trash2,
    Send,
    Calendar,
    Archive,
    XCircle,
    Activity,
    ChevronDown,
    ChevronRight,
    ArrowRight,
} from "lucide-react";
import { DAYS, dayName, parseOperatingHours, timeRange, type Day } from "@/lib/operatingHours";
import { cn } from "@/lib/utils";
import "./activity-feed.css";
import type { ActivityLogWithUser } from "@shared/schema";

interface ActivityFeedProps {
    entityType: string;
    entityId: string;
    limit?: number;
    className?: string;
}

// Activity type to icon mapping
const activityIcons: Record<string, React.ReactNode> = {
    created: <Plus className="h-4 w-4" />,
    updated: <Pencil className="h-4 w-4" />,
    deleted: <Trash2 className="h-4 w-4" />,
    sent: <Send className="h-4 w-4" />,
    scheduled: <Calendar className="h-4 w-4" />,
    archived: <Archive className="h-4 w-4" />,
    cancelled: <XCircle className="h-4 w-4" />,
};

// Activity type to color mapping
const activityColors: Record<string, string> = {
    created: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    updated: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
    deleted: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
    sent: "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400",
    scheduled: "bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400",
    archived: "bg-gray-100 text-gray-600 dark:bg-gray-900/30 dark:text-gray-400",
    cancelled: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
};

interface ActivityItemProps {
    activity: ActivityLogWithUser;
}

function ActivityItem({ activity }: ActivityItemProps) {
    const { t, i18n } = useTranslation();
    const [isOpen, setIsOpen] = React.useState(false);

    // Parse activity.changes defensively - it might be a JSON string from the DB
    const parsedChanges = React.useMemo(() => {
        if (!activity.changes) return {};
        
        try {
            if (typeof activity.changes === 'string') {
                return JSON.parse(activity.changes);
            } else if (typeof activity.changes === 'object') {
                return activity.changes;
            }
        } catch (error) {
            console.warn('Failed to parse activity.changes:', error);
        }
        
        return {};
    }, [activity.changes]);

    const hasChanges = parsedChanges && Object.keys(parsedChanges).length > 0;

    const icon = activityIcons[activity.activityType] || <Activity className="h-4 w-4" />;
    const colorClass = activityColors[activity.activityType] || "bg-gray-100 text-gray-600 dark:bg-gray-900/30 dark:text-gray-400";

    const userName = activity.user?.firstName && activity.user?.lastName
        ? `${activity.user.firstName} ${activity.user.lastName}`
        : activity.user?.email || t('activityFeed.unknownUser');

    const userInitials = activity.user?.firstName && activity.user?.lastName
        ? `${activity.user.firstName[0]}${activity.user.lastName[0]}`
        : activity.user?.email?.[0]?.toUpperCase() || '?';

    const formattedTime = activity.createdAt
        ? formatDistanceToNow(new Date(activity.createdAt), {
            addSuffix: true,
            locale: i18n.language.startsWith('es') ? es : undefined,
        })
        : '';

    return (
        <div className="af-item flex gap-3 py-3 group" data-type={activity.activityType}>
            {/* Timeline line and dot */}
            <div className="flex flex-col items-center">
                <div className={cn("af-dot w-8 h-8 rounded-full flex items-center justify-center", colorClass)}>
                    {icon}
                </div>
                <div className="af-line w-px flex-1 bg-border mt-2 group-last:hidden" />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 pb-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <Avatar className="af-avatar h-6 w-6">
                            <AvatarImage src={activity.user?.avatarUrl || undefined} />
                            <AvatarFallback className="text-xs bg-muted">
                                {userInitials}
                            </AvatarFallback>
                        </Avatar>
                        <span className="font-medium text-sm text-foreground truncate">
                            {userName}
                        </span>
                        <Badge variant="outline" className={cn("af-chip text-xs shrink-0", colorClass)}>
                            {t(`activityFeed.types.${activity.activityType}`, { defaultValue: activity.activityType })}
                        </Badge>
                    </div>
                    <time dateTime={String(activity.createdAt)} className="af-time text-xs text-muted-foreground shrink-0">
                        {formattedTime}
                    </time>
                </div>

                {activity.description && (
                    <p className="af-desc text-sm text-muted-foreground mt-1">
                        {activity.description}
                    </p>
                )}

                {/* Expandable changes section */}
                {hasChanges && (
                    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="mt-2">
                        <CollapsibleTrigger asChild>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="af-toggle h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                            >
                                {isOpen ? (
                                    <ChevronDown className="h-3 w-3 mr-1" />
                                ) : (
                                    <ChevronRight className="h-3 w-3 mr-1" />
                                )}
                                {t('activityFeed.viewChanges', { count: Object.keys(parsedChanges).length })}
                            </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="mt-2">
                            <div className="af-changes bg-muted rounded-lg p-3 space-y-2">
                                {Object.entries(parsedChanges).map(([field, values]) => {
                                    const changeValues = field === 'operatingHours'
                                        ? changedHours(values as { old: unknown; new: unknown }, t, i18n.language)
                                        : values as unknown as { old: any; new: any };
                                    return (
                                        <div key={field} className="flex items-start gap-2 text-sm">
                                            <span className="font-medium text-muted-foreground min-w-[100px]">
                                                {t(`activityFeed.fields.${field}`, { defaultValue: field })}:
                                            </span>
                                            <div className="flex-1">
                                                <span className="line-through text-muted-foreground/70">
                                                    {formatValue(changeValues.old)}
                                                </span>
                                                <span className="mx-2 text-muted-foreground/70">→</span>
                                                <span className="text-foreground">
                                                    {formatValue(changeValues.new)}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </CollapsibleContent>
                    </Collapsible>
                )}
            </div>
        </div>
    );
}

/** Hours are saved as JSON for the whole week; this keeps the days that changed, as people read them. */
function changedHours(change: { old: unknown; new: unknown }, t: (key: string) => string, language: string) {
    const before = parseOperatingHours(change.old);
    const after = parseOperatingHours(change.new);
    const text = (hours: typeof before, day: Day) => {
        if (!hours || typeof hours === 'string') return hours ?? t('shops.notSpecified');
        const entry = hours[day];
        return entry ? timeRange(entry, language) : t(entry === null ? 'shops.closed' : 'shops.notSpecified');
    };
    if ([before, after].every((hours) => !hours || typeof hours === 'string')) return { old: before, new: after };
    const days = DAYS.filter((day) => text(before, day) !== text(after, day));
    const list = (hours: typeof before) =>
        !hours || typeof hours === 'string'
            ? hours
            : days.map((day) => `${dayName(day, language)} ${text(hours, day)}`).join(', ');
    return { old: list(before), new: list(after) };
}

function formatValue(value: any): string {
    if (value === null || value === undefined) return '(empty)';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (Array.isArray(value)) return value.length ? value.join(', ') : '(none)';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

function ActivityFeedSkeleton() {
    return (
        <div className="space-y-4">
            {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3">
                    <Skeleton className="w-8 h-8 rounded-full" />
                    <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                            <Skeleton className="h-6 w-6 rounded-full" />
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-5 w-16 rounded-full" />
                        </div>
                        <Skeleton className="h-4 w-3/4" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function ActivityFeed({ entityType, entityId, limit = 20, className }: ActivityFeedProps) {
    const { t } = useTranslation();
    const [, setLocation] = useLocation();
    const [offset, setOffset] = useState(0);
    const [combinedLogs, setCombinedLogs] = useState<ActivityLogWithUser[]>([]);
    const [hasMore, setHasMore] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [seenOffsets, setSeenOffsets] = useState<Set<number>>(new Set());

    const { data, isLoading, error } = useEntityActivityLogs(entityType, entityId, { limit, offset });

    React.useEffect(() => {
        setOffset(0);
        setCombinedLogs([]);
        setHasMore(true);
        setIsLoadingMore(false);
        setSeenOffsets(new Set());
    }, [entityType, entityId, limit]);

    // Initialize combinedLogs with first page data
    React.useEffect(() => {
        if (data && offset === 0 && !seenOffsets.has(0)) {
            setCombinedLogs(data.logs);
            setHasMore(data.pagination.hasMore);
            setSeenOffsets(prev => new Set(prev).add(0));
        }
    }, [data, offset, seenOffsets]);

    const handleLoadMore = useCallback(async () => {
        if (!hasMore || isLoadingMore) return;

        setIsLoadingMore(true);
        const newOffset = offset + limit;
        setOffset(newOffset);
    }, [offset, limit, hasMore, isLoadingMore]);

    // Update combinedLogs and hasMore when new data arrives
    React.useEffect(() => {
        if (data && offset > 0 && !seenOffsets.has(offset)) {
            setCombinedLogs(prev => [...prev, ...data.logs]);
            setHasMore(data.pagination.hasMore);
            setIsLoadingMore(false);
            setSeenOffsets(prev => new Set(prev).add(offset));
        }
    }, [data, offset, seenOffsets]);

    if (isLoading && offset === 0) {
        return <ActivityFeedSkeleton />;
    }

    if (error) {
        return (
            <div className="af-state text-center py-8 text-muted-foreground">
                <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>{t('activityFeed.errorLoading')}</p>
            </div>
        );
    }

    if (!combinedLogs.length) {
        return (
            <div className="af-state flex flex-col items-center justify-center py-12 text-center">
                <div className="af-state-icon w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <Activity className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-medium text-foreground mb-2">
                    {t('activityFeed.noActivity')}
                </h3>
                <p className="text-muted-foreground max-w-sm">
                    {t('activityFeed.noActivityDescription')}
                </p>
            </div>
        );
    }

    return (
        <div className={cn("af-feed space-y-0", className)}>
            {combinedLogs.map((activity) => (
                <ActivityItem key={activity.id} activity={activity} />
            ))}

            {hasMore && (
                <div className="pt-4 text-center">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="af-more text-muted-foreground"
                        onClick={handleLoadMore}
                        disabled={isLoadingMore}
                    >
                        {isLoadingMore ? t('activityFeed.loading') : t('activityFeed.loadMore')}
                    </Button>
                </div>
            )}

            <div className="af-footer pt-3 text-center border-t border-border mt-3">
                <Button
                    variant="link"
                    size="sm"
                    className="af-all text-xs text-muted-foreground hover:text-primary"
                    onClick={() => setLocation(`/management?tab=activity-logs&entityType=${entityType}`)}
                >
                    {t('activityFeed.viewAllLogs', 'View all activity logs')}
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
            </div>
        </div>
    );
}
