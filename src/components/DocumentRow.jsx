
import { useEffect, useRef, useState } from "react";
import { FileText, Trash2 } from "lucide-react";
import client from "../services/api/client";

function DocumentRow({
  doc,
  formatSize,
  formatDate,
  deletingId,
  onDelete,
  onStatusChange,
}) {
  const [status, setStatus] = useState(
    String(doc.status || "queued").toLowerCase()
  );

  const statusRef = useRef(status);
  const onStatusChangeRef = useRef(onStatusChange);

  // Keep latest callback without restarting polling.
  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  // Sync when parent receives a refreshed document status.
  useEffect(() => {
    const nextStatus = String(doc.status || "queued").toLowerCase();

    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }, [doc.status]);

  useEffect(() => {
    const initialStatus = String(doc.status || "queued").toLowerCase();

    if (!["queued", "processing"].includes(initialStatus)) {
      return;
    }

    let active = true;
    let intervalId = null;

    const stopPolling = () => {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const checkStatus = async () => {
      try {
        const response = await client.get(
          `/documents/${doc.id}/status`
        );

        const data = response.data?.data ?? response.data;

        if (!active || !data?.status) return;

        const nextStatus = String(data.status).toLowerCase();

        // Avoid unnecessary state updates.
        if (statusRef.current !== nextStatus) {
          statusRef.current = nextStatus;
          setStatus(nextStatus);

          onStatusChangeRef.current?.(doc.id, nextStatus);
        }

        // Stop once processing is finished.
        if (["indexed", "failed", "deleted"].includes(nextStatus)) {
          stopPolling();
        }
      } catch (error) {
        if (!active) return;

        const code = error.response?.status;

        console.error(
          "Document status check failed:",
          code || error.message
        );

        // Deleted document.
        if (code === 404) {
          stopPolling();

          if (statusRef.current !== "deleted") {
            statusRef.current = "deleted";
            setStatus("deleted");
            onStatusChangeRef.current?.(doc.id, "deleted");
          }

          return;
        }

        // Authentication/session errors: stop polling.
        if (code === 401 || code === 419) {
          stopPolling();
        }
      }
    };

    // Check immediately, then every 2 seconds.
    checkStatus();
    intervalId = setInterval(checkStatus, 2000);

    return () => {
      active = false;
      stopPolling();
    };
  }, [doc.id]);

  const normalizedStatus = String(status).toLowerCase();

  const isIndexed = normalizedStatus === "indexed";
  const isFailed = normalizedStatus === "failed";

  const statusLabel =
    normalizedStatus.charAt(0).toUpperCase() +
    normalizedStatus.slice(1);

  return (
    <tr>
      <td>
        <div className="file-name">
          <div className="file-type-icon">
            <FileText size={17} />
          </div>
          <b>{doc.name}</b>
        </div>
      </td>

      <td>{doc.type}</td>

      <td>{formatSize(doc.size)}</td>

      <td>{formatDate(doc.created_at)}</td>

      <td>
        <span
          className={`doc-status ${
            isIndexed ? "done" : isFailed ? "failed" : "pending"
          }`}
        >
          <span />
          {statusLabel}
        </span>
      </td>

      <td>
        <button
          className="row-action"
          title="Remove document"
          disabled={deletingId === doc.id}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(doc.id);
          }}
        >
          <Trash2 size={16} />
        </button>
      </td>
    </tr>
  );
}

export default DocumentRow;
