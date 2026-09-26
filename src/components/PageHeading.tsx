// @ts-nocheck
import { cn } from "../lib/utils.ts";
import "./PageHeading.css";

function PageHeading({ title, eyebrow, description, action }) {
  return (
    <div className="page-heading">
      <div>
        <p className="pageheading-element-1">{eyebrow}</p>
        <h1 className="pageheading-element-2">{title}</h1>
        <p className="pageheading-element-3">{description}</p>
      </div>
      {action}
    </div>
  );
}

export default PageHeading;
