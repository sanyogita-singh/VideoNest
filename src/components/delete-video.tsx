import api from "../services/api";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { VideoContract } from "../contracts/VideoContract";


export function DeleteVideo(){

    const [videos, setVideos] = useState<VideoContract[]>([{video_id:0, title:'', description:'', url:'', comments:'', views:0, likes:0, category_id:0}]);

    let navigate = useNavigate();

    let params = useParams();


    function LoadVideos(){
        api.get(`/get-video/${params.id}`)
        .then(response =>{ 
            setVideos(response.data);
        })
    }


    useEffect(()=>{
        LoadVideos();
    },[])

    function handleDeleteClick(){
        api.delete(`/delete-video/${params.id}`)
        .then(()=>{
            console.log('deleted');
        })
        alert('Video Deleted');
        navigate('/admin-dashboard');
    }

    return(
        <div>
            <h2>Delete Video</h2>
            <h4>Are you sure?</h4>
            <dl>
                <dt>Title</dt>
                <dd>{videos[0].title}</dd>
                <dt>Preview</dt>
                <dd>
                    <iframe src={videos[0].url} width={300} height={200}></iframe>
                </dd>
            </dl>
            <button onClick={handleDeleteClick} className="btn btn-danger">Yes</button>
            <Link to="/admin-dashboard" className="btn btn-warning mx-2">No</Link>
        </div>
    )
}