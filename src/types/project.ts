export enum ProjectStatus {
  ONGOING = "ongoing",
  COMPLETED = "completed",
  UPCOMING = "upcoming",
}

/** Common elevator values. Stored as free text; the admin form offers these as suggestions. */
export enum ElevatorType {
  NOT_AVAILABLE = "Not Available",
  AVAILABLE = "Available",
  ONE = "1 Nos",
  TWO = "2 Nos",
  THREE = "3 Nos",
  FOUR = "4 Nos",
  KOREAN = "Korean Lift"
}

/** Common parking values. Stored as free text; the admin form offers these as suggestions. */
export enum ParkingAvailability {
  NOT_AVAILABLE = "Not Available",
  AVAILABLE = "Available",
  LIMITED = "Limited",
}

export interface ProjectDetails {
  elevator?: string;
  parking?: string;
  floors?: string;
  fullAddress?: string;
}

/** A project as the public UI renders it (image and brochure are resolved URLs). */
export interface Project {
  id: string;
  slug?: string;
  title: string;
  location: string;
  status: ProjectStatus;
  image: string;
  landArea?: string;
  buildingHeight?: string;
  flatSizes?: string[];
  units?: number;
  completionDate?: string;
  brochureUrl?: string;
  details?: ProjectDetails;
}
