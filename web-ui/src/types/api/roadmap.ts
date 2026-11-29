export interface RoadmapVoteReq {
  /** Random id generated in this browser; the server stores only a keyed hash of it. */
  voter: string;
}

export interface RoadmapVoteRes {
  votes: number;
}
